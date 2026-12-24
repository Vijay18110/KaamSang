import express from 'express';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';

export function installPhotos({ app, db, client, auth, wrap, fail, limit }) {
  const listings = db.collection('listings');
  const photos = db.collection('listing_photos');
  const route = '/api/v1/listings/:id/photo';
  app.get(route, wrap(async (req,res) => {
    const row = await listings.findOne({id:req.params.id,hidden:{$ne:true},status:{$ne:'paused'}});
    const image = row?.photo_id && await photos.findOne({_id:row.photo_id});
    if (!image) return fail(res,'Photo unavailable',404);
    res.set('Cache-Control','no-store').type('image/webp').send(Buffer.from(image.bytes.buffer));
  }));

  async function save(req,res) {
    const filter = {id:req.params.id,user_id:req.userId,hidden:{$ne:true}};
    if (!await listings.findOne(filter)) return fail(res,'Listing not found',404);
    let bytes;
    if (req.method === 'PUT') {
      if (!Buffer.isBuffer(req.body)) return fail(res,'Choose a JPEG, PNG or WebP file');
      try {
        const image = sharp(req.body,{limitInputPixels:25000000});
        const info = await image.metadata();
        if (!['jpeg','png','webp'].includes(info.format)) return fail(res,'Unsupported image');
        bytes = await image.rotate().resize(1000,800,{fit:'inside',withoutEnlargement:true}).webp().toBuffer();
      } catch { return fail(res,'Invalid or oversized photo'); }
    }
    const photoId = bytes ? randomUUID() : null;
    const session = client.startSession();
    let previous;
    try {
      await session.withTransaction(async () => {
        previous = await listings.findOneAndUpdate(filter, {$set:{photo_id:photoId}}, {session,returnDocument:'before'});
        if (!previous) return;
        if (bytes) await photos.insertOne({_id:photoId,bytes},{session});
        if (previous.photo_id) await photos.deleteOne({_id:previous.photo_id},{session});
      });
    } finally { await session.endSession(); }
    if (!previous) return fail(res,'Listing not found',404);
    res.json({photo_id:photoId});
  }
  app.put(route,auth,limit(20,60000),express.raw({type:['image/jpeg','image/png','image/webp'],limit:'5mb'}),wrap(save));
  app.delete(route,auth,wrap(save));
}
