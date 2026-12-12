import { readFileSync } from 'node:fs';
export const manifest = JSON.parse(readFileSync(new URL('../../docs/brand/manifest.json', import.meta.url), 'utf8'));
const attributes = object => Object.entries(object).map(([key, value]) => `${key}="${value}"`).join(' ');
const rectangle = (shape, fill) => `<rect ${attributes(shape)} fill="${fill}"/>`;
const shapes = () => Object.fromEntries([['tile', manifest.geometry.tile], ...manifest.geometry.mark.map(({ layer, ...shape }) => [layer, shape])]);

export function paintDefinitions(id, prefix = '') {
  const palette = manifest.variants[id];
  if (!palette) throw new Error(`Unknown logo: ${id}`);
  return Object.entries(shapes()).map(([name, shape]) => {
    const layers = palette[name];
    const gradients = layers.map((layer, index) => {
      const stops = layer.stops.map(stop => `<stop offset="${stop.offset}" stop-color="${stop.color}"${stop.opacity === undefined ? '' : ` stop-opacity="${stop.opacity}"`}/>`).join('');
      const gradientID = `${prefix}${name}-${index}`;
      return layer.type === 'radial'
        ? `<radialGradient id="${gradientID}" cx="${layer.center[0]}" cy="${layer.center[1]}" r="${layer.radius}">${stops}</radialGradient>`
        : `<linearGradient id="${gradientID}" x1="${layer.start[0]}" y1="${layer.start[1]}" x2="${layer.end[0]}" y2="${layer.end[1]}">${stops}</linearGradient>`;
    }).join('');
    return gradients + (layers.length > 1 ? `<clipPath id="${prefix}${name}-clip"><rect ${attributes(shape)}/></clipPath>` : '');
  }).join('');
}

export function paintShape(id, name, shape = shapes()[name], prefix = '') {
  const layers = manifest.variants[id][name];
  if (layers.length === 1) return rectangle(shape, `url(#${prefix}${name}-0)`);
  const { rx, ...bounds } = shape;
  return `<g clip-path="url(#${prefix}${name}-clip)">${layers.map((_, index) => rectangle(bounds, `url(#${prefix}${name}-${index})`)).join('')}</g>`;
}

export function webCatalog() {
  return Object.fromEntries(Object.entries(manifest.variants).map(([id, palette]) => [id, {
    name: palette.name,
    image: 'data:image/svg+xml,' + encodeURIComponent(svg(id)),
    definitions: paintDefinitions(id, 'sv-'),
    paints: Object.fromEntries(Object.keys(shapes()).map(name => [name, paintShape(id, name, undefined, 'sv-')])),
  }]));
}

export function svg(id, format = 'desktop') {
  const appIcon = format === 'ios';
  const tile = { ...manifest.geometry.tile };
  if (appIcon) delete tile.rx;
  const cards = manifest.geometry.mark.map(({ layer, ...shape }) => paintShape(id, layer, shape)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${appIcon ? '26 26 204 204' : '0 0 256 256'}"><defs>${paintDefinitions(id)}</defs>${paintShape(id, 'tile', tile)}${cards}${appIcon ? '' : '<rect x="27" y="27" width="202" height="202" rx="47" fill="none" stroke="#fff" stroke-opacity="0.07" stroke-width="2"/>'}</svg>\n`;
}
