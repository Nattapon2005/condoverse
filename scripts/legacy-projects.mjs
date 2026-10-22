// Parse only reviewed INSERT data. Never execute the legacy SQL dump.
export function readRows(sql, table) {
  if (!/^[a-z_]+$/.test(table)) throw new Error('Invalid table name');
  const insert = new RegExp('INSERT INTO `' + table + '` \\(([^)]+)\\) VALUES\\s*', 'g');
  const rows = [];
  for (const match of sql.matchAll(insert)) {
    const columns = [...match[1].matchAll(/`([^`]+)`/g)].map(value => value[1]);
    const tokens = /\s*('(?:\\[\s\S]|''|[^'])*'|NULL|-?\d+(?:\.\d+)?|[(),;])/gy;
    tokens.lastIndex = match.index + match[0].length;
    let row = null;
    let ended = false;
    for (;;) {
      const token = tokens.exec(sql)?.[1];
      if (!token) throw new Error(`Invalid INSERT data for ${table}`);
      if (token === ';') { ended = true; break; }
      if (token === '(') { row = []; continue; }
      if (token === ')') {
        if (!row || row.length !== columns.length) throw new Error(`Column mismatch for ${table}`);
        rows.push(Object.fromEntries(columns.map((column, index) => [column, row[index]])));
        row = null;
        continue;
      }
      if (token === ',') continue;
      if (!row) throw new Error(`Unexpected value for ${table}`);
      row.push(token === 'NULL' ? null : token.startsWith("'")
        ? token.slice(1, -1).replace(/''/g, "'").replace(/\\([\s\S])/g, (_, char) => ({ n: '\n', r: '\r', t: '\t', '0': '\0' })[char] ?? char)
        : Number(token));
    }
    if (!ended || row) throw new Error(`Incomplete INSERT for ${table}`);
  }
  return rows;
}

export function legacyProjects(sql) {
  const facilities = new Map(readRows(sql, 'facilities').map(row => [row.id, row.name]));
  const links = readRows(sql, 'condo_facilities');
  const images = readRows(sql, 'condo_images');
  return readRows(sql, 'condominiums').map(row => {
    for (const key of ['id', 'name', 'address', 'district', 'province', 'description']) {
      if (typeof row[key] !== 'string' || !row[key].trim()) throw new Error(`Missing ${key}`);
    }
    if (!Number.isFinite(row.latitude) || Math.abs(row.latitude) > 90 ||
        !Number.isFinite(row.longitude) || Math.abs(row.longitude) > 180 ||
        !Number.isFinite(row.startingPrice) || row.startingPrice <= 0) throw new Error(`Invalid location or price: ${row.name}`);
    // These are the two Thai projects reviewed in condoverse.sql.
    if (!['Bangkok', 'Chiang Mai'].includes(row.province)) throw new Error(`Country needs review: ${row.name}`);
    const slug = row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return {
      id: row.id, slug, name: row.name, description: row.description,
      address: row.address, district: row.district, province: row.province, country: 'Thailand',
      latitude: row.latitude, longitude: row.longitude, startingPrice: row.startingPrice,
      coverImage: row.coverImage || '/images/residence.jpg',
      gallery: images.filter(image => image.condoId === row.id).map(image => image.imageUrl),
      amenities: links.filter(link => link.condoId === row.id).map(link => facilities.get(link.facilityId)).filter(Boolean),
      status: 'ACTIVE', published: true,
    };
  });
}
