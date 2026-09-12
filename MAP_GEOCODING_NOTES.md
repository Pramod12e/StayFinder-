# StayFinder: Map, Geocoding, Marker, and Popup Notes

## Goal

Each StayFinder listing should display a map at the location entered by the
user. It should not always show one fixed city. The map also has a red marker
and a popup containing the listing title.

## The complete data flow

```text
User enters a location when creating a listing
        ↓
Node.js sends that location text to Mapbox Forward Geocoding
        ↓
Mapbox returns a GeoJSON Point with [longitude, latitude]
        ↓
The Point is saved as listing.geometry in MongoDB
        ↓
The show page sends that listing data to browser JavaScript
        ↓
Mapbox GL JS centers the map, adds a marker, and displays a popup
```

## 1. Package added

File changed: `package.json`

Installed:

```bash
npm install @mapbox/mapbox-sdk --legacy-peer-deps
```

Why: `@mapbox/mapbox-sdk` is used by the **Node.js backend** to ask Mapbox for
coordinates. The `--legacy-peer-deps` option was needed because the project
already has a Cloudinary package peer-dependency conflict.

This is different from Mapbox GL JS:

- `@mapbox/mapbox-sdk`: backend; converts a place name to coordinates.
- `mapbox-gl-js`: browser; draws the interactive map.

## 2. Mapbox secret/token setup

File used: `.env` (not committed to GitHub)

```env
MAP_TOKEN=your_mapbox_public_access_token
```

File using it: `app.js`

```js
require("dotenv").config();
```

Why: environment variables keep the token outside the source code. `app.js`
loads `.env` before controllers read `process.env.MAP_TOKEN`.

## 3. Listing model stores coordinates

File changed: `models/listing.js`

Added `geometry`:

```js
geometry: {
    type: {
        type: String,
        enum: ["Point"],
        required: true
    },
    coordinates: {
        type: [Number],
        required: true
    }
}
```

Why: every listing needs a place for its map location in MongoDB.

Example saved value:

```js
geometry: {
    type: "Point",
    coordinates: [85.0985, 20.9517]
}
```

Important: coordinate order is always:

```js
[longitude, latitude]
```

Not `[latitude, longitude]`.

## 4. Forward geocoding when a listing is created

File changed: `controllers/listings.js`

Imports and creates a Mapbox geocoding client:

```js
const mbxGeocoding = require("@mapbox/mapbox-sdk/services/geocoding");
const mapToken = process.env.MAP_TOKEN;
const geocodingClient = mbxGeocoding({ accessToken: mapToken });
```

In `createListing`, the backend calls:

```js
let response = await geocodingClient
    .forwardGeocode({
        query: req.body.listing.location,
        limit: 1,
    })
    .send();
```

What this does:

- `req.body.listing.location` is the place typed in the listing form.
- `forwardGeocode` means place text → coordinates.
- `limit: 1` requests one best Mapbox result.
- `await` waits until Mapbox returns its response.

Then the result is saved on the new listing:

```js
newListing.geometry = response.body.features[0].geometry;
```

For example:

```text
"Bhubaneswar" → [85.8245, 20.2961]
```

### Forward vs backward geocoding

- **Forward geocoding:** `"Bhubaneswar"` → `[85.8245, 20.2961]`. This is what
  StayFinder currently uses.
- **Backward geocoding:** `[85.8245, 20.2961]` → `"Bhubaneswar"`. Use this if
  the user clicks a map and the app needs to discover the address.

## 5. Mapbox libraries loaded in the layout

File changed: `views/layouts/boilerplate.ejs`

```html
<link href="https://api.mapbox.com/mapbox-gl-js/v3.30.0/mapbox-gl.css" rel="stylesheet">
<script src="https://api.mapbox.com/mapbox-gl-js/v3.30.0/mapbox-gl.js"></script>
```

Why: every page using the common layout can access `mapboxgl`. CSS gives the
map its appearance; JavaScript creates and controls the map.

## 6. Listing show page supplies data and a map container

File changed: `views/listings/show.ejs`

Before loading `map.js`, EJS puts server data into browser variables:

```ejs
<script>
    const mapToken = "<%= process.env.MAP_TOKEN %>";
    const listing = <%- JSON.stringify(listing) %>;
</script>
```

Why: EJS runs on the server; `map.js` runs in the browser. These variables
pass the token and current listing from the server to the browser.

The page contains the map container:

```html
<div id="map"></div>
```

It loads the map script:

```html
<script src="/javaScript/map.js"></script>
```

The path must match the file location:

```text
public/javaScript/map.js  →  /javaScript/map.js
```

## 7. Browser map, marker, and popup

File changed: `public/javaScript/map.js`

First, authorize Mapbox:

```js
mapboxgl.accessToken = mapToken;
```

Then create a map centered at this listing's saved coordinates:

```js
const map = new mapboxgl.Map({
    container: "map",
    center: listing.geometry.coordinates,
    zoom: 9
});
```

Why: `container: "map"` connects Mapbox to `<div id="map">`. `center` is no
longer a hard-coded city; it uses the current listing's `geometry.coordinates`.

Then add the red marker and popup:

```js
const newMarker = new mapboxgl.Marker({ color: "red" })
    .setLngLat(listing.geometry.coordinates)
    .setPopup(
        new mapboxgl.Popup({ offset: 25 })
            .setHTML(`<h4>${listing.title}</h4><p>Exact Location will be provided after booking</p>`)
    )
    .addTo(map);
```

What each method does:

- `new mapboxgl.Marker({ color: "red" })`: creates a red marker.
- `.setLngLat(...)`: places it at the listing's coordinates.
- `new mapboxgl.Popup({ offset: 25 })`: creates a small information box and
  moves it slightly above the marker.
- `.setHTML(...)`: sets the popup content. The listing title is dynamic.
- `.addTo(map)`: finally displays the marker on the map.

The popup appears when the user clicks the marker.

## 8. Map size

File changed: `public/css/style.css`

```css
#map {
    height: 300px;
    width: 80vh;
}
```

Why: a map container needs a visible height. Without a height, Mapbox may load
but appear blank or invisible.

## Files involved

| File | Responsibility |
| --- | --- |
| `.env` | Stores `MAP_TOKEN`. |
| `package.json` | Lists `@mapbox/mapbox-sdk`. |
| `controllers/listings.js` | Forward-geocodes new listing locations and saves geometry. |
| `models/listing.js` | Defines the saved GeoJSON Point structure. |
| `views/layouts/boilerplate.ejs` | Loads Mapbox GL CSS and JavaScript. |
| `views/listings/show.ejs` | Creates the map element and sends the listing data to the browser. |
| `public/javaScript/map.js` | Renders the map, red marker, and popup. |
| `public/css/style.css` | Gives the map visible dimensions. |

## Current limitation to remember

Geocoding currently runs only in `createListing`. If a user changes a listing's
location in the edit form, `geometry` is not updated yet. Later, add the same
forward-geocoding step to `updateListing` when location editing should move the
map marker.

Also, listings created before `geometry` was added may not have coordinates.
They need geometry added or must be recreated before the map code can use them.
