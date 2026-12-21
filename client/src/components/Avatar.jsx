import { colorFor } from '../lib/constants.js';

export default function Avatar({ person, size = 32 }) {
  if (!person) return null;
  return (
    <span
      className="avatar"
      style={{ background: colorFor(person.index), width: size, height: size, fontSize: size * 0.45 }}
      title={person.name}
    >
      {person.name.slice(0, 1).toUpperCase()}
    </span>
  );
}
