/** Flat maps in kilometres. The tracer map uses the same plane as src/transport/captex_eval.py
 * (85 km per degree of longitude, 111 km per degree of latitude), so the fitted puff and the
 * measured gas are drawn exactly where the model puts them. */

export type Plane = {
  /** Longitude and latitude of the top left corner. */
  west: number;
  north: number;
  kmPerLon: number;
  kmPerLat: number;
  width: number;
  height: number;
};

export function plane(
  box: { west: number; east: number; south: number; north: number },
  kmPerLon: number,
  kmPerLat = 111,
): Plane {
  return {
    west: box.west,
    north: box.north,
    kmPerLon,
    kmPerLat,
    width: (box.east - box.west) * kmPerLon,
    height: (box.north - box.south) * kmPerLat,
  };
}

export function toPlane(p: Plane, lon: number, lat: number): [number, number] {
  return [(lon - p.west) * p.kmPerLon, (p.north - lat) * p.kmPerLat];
}

/** Flat [lon, lat, lon, lat, ...] rings from outlines.json as one SVG path. */
export function toPath(p: Plane, rings: number[][], closed: boolean): string {
  return rings
    .map((ring) => {
      let d = "";
      for (let i = 0; i < ring.length; i += 2) {
        const [x, y] = toPlane(p, ring[i], ring[i + 1]);
        d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      return closed ? `${d}Z` : d;
    })
    .join("");
}
