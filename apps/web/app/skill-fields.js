import { FormField } from './form-kit';

export function skillOptions(values) {
  return {
    tags: (values.tags || '').split(',').map(tag => tag.trim()).filter(Boolean),
    serviceRadiusKm: values.radius ? Number(values.radius) : null,
  };
}

export function SkillFields({ register, errors }) {
  return (
    <>
      <FormField id="skill-tags" label="Tags (up to 10, comma separated)" error={errors.tags?.message}>
        <input id="skill-tags" placeholder="Repairs, installation" {...register('tags', {
          validate: value => {
            const { tags } = skillOptions({ tags: value });
            return (tags.length <= 10 && tags.every(tag => tag.length <= 40)) || 'Use up to 10 tags of 40 characters each';
          },
        })} />
      </FormField>
      <FormField id="skill-radius" label="Travel distance from map pin (km)" error={errors.radius?.message}>
        <input type="number" id="skill-radius" placeholder="No limit" min="1" max="100" {...register('radius', {
          validate: value => !value || (Number.isInteger(Number(value)) && value >= 1 && value <= 100) || 'Use a whole number from 1 to 100',
        })} />
      </FormField>
    </>
  );
}
