// The public track library: circuits with a real start/finish line, imported from open
// databases (supabase/catalog). Same wording as Android's TrackLibrary.
export const LIBRARY_LABEL = 'Track library';

const ATTRIBUTION = {
  lapviz: 'Circuit data by LapViz.com, CC BY 4.0',
  osm: '© OpenStreetMap contributors, ODbL',
};

/** Credit the source licence requires, shown wherever a library track is shown. */
export const libraryAttribution = source => ATTRIBUTION[source] ?? null;
