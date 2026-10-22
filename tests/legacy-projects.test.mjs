import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readRows, legacyProjects } from '../scripts/legacy-projects.mjs';

test('legacy SQL project import retains source addresses, coordinates and facilities', () => {
  const projects = legacyProjects(readFileSync(new URL('../condoverse.sql', import.meta.url), 'utf8'));
  assert.equal(projects.length, 2);
  assert.deepEqual(projects.map(p => [p.name, p.latitude, p.longitude]), [
    ['The Sky Vertex Sukhumvit', 13.7392, 100.5603],
    ['Nimman Garden Residence', 18.7999, 98.9673],
  ]);
  assert.equal(projects[0].address, '123 Sukhumvit Rd');
  assert.equal(projects[1].address, '88 Nimmanhaemin Rd');
  assert.equal(projects[0].amenities.length, 5);
  assert.equal(projects[0].gallery.length, 2);
  assert.equal('ownerId' in projects[0], false);
});

test('SQL parser handles escaped strings and punctuation without executing statements', () => {
  const sql = "INSERT INTO `example` (`name`, `value`) VALUES ('Nimman\\'s cafe, (north); road', NULL), ('It''s here', 13.5); DROP TABLE users;";
  assert.deepEqual(readRows(sql, 'example'), [{ name: "Nimman's cafe, (north); road", value: null }, { name: "It's here", value: 13.5 }]);
  assert.deepEqual(readRows(sql, 'users'), []);
});
