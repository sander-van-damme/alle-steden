// An equirectangular view adjusted to Belgium's latitude avoids stretching the east–west axis.
export const belgiumMapSize = Object.freeze({ width: 540, height: 435 });
const origin = { lon: 2.46, lat: 51.58 };
const yScale = 188, xScale = yScale * Math.cos(50.75 * Math.PI / 180);
export const belgiumMapPoint = (lon, lat) => [(24 + (lon - origin.lon) * xScale).toFixed(2), (20 + (origin.lat - lat) * yScale).toFixed(2)];

// Give each pin a larger, invisible target without masking nearby towns:
// clip its square at the midpoint between it and every nearby city.
export function pinTarget([x, y], cities, radius = 22) {
  let polygon = [[x-radius, y-radius], [x+radius, y-radius], [x+radius, y+radius], [x-radius, y+radius]];
  for (const { center: [otherX, otherY] } of cities) {
    const dx = otherX - x, dy = otherY - y;
    if ((!dx && !dy) || Math.hypot(dx, dy) > 2 * Math.SQRT2 * radius) continue;
    const signedDistance = ([px, py]) => (px - x) * dx + (py - y) * dy - (dx * dx + dy * dy) / 2;
    polygon = polygon.flatMap((end, i) => {
      const start = polygon.at(i - 1);
      const a = signedDistance(start), b = signedDistance(end);
      if ((a <= 0) === (b <= 0)) return b <= 0 ? [end] : [];
      const fraction = a / (a - b);
      const boundary = start.map((value, axis) => value + fraction * (end[axis] - value));
      return b <= 0 ? [boundary, end] : [boundary];
    });
  }
  return polygon.map(vertex => vertex.map(value => Number(value.toFixed(2))));
}
