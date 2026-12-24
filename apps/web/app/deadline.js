export function applicationClosed(post) {
  return Boolean(post?.apply_by && Date.now() > Date.parse(post.apply_by + 'T23:59:59.999+05:30'));
}
