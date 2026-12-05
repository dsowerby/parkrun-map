var mymap;
var events;
var position;
var options = {};
var events;
var countries;
var athleteData = [];
var iconColours = ['red', 'orange-dark', 'orange', 'yellow', 'blue-dark', 'cyan', 'purple', 'violet', 'pink', 'blue', 'green-dark', 'green']

function parseName(nameevent) {
	if (typeof(nameevent) !== 'undefined') {
		return nameevent.properties.EventLongName;
	}
	return undefined;
}

function parseEventId(eventidevent) {
	if (typeof(eventidevent) !== 'undefined') {
		return eventidevent.properties.eventname;
	}
	return undefined;
}

function parseLongitude(longevent) {
	if (typeof(longevent) !== 'undefined') {
		return parseFloat(longevent.geometry.coordinates[0]);
	}
	return undefined;
}

function parseLatitude(latevent) {
	if (typeof(latevent) !== 'undefined') {
		return parseFloat(latevent.geometry.coordinates[1]);
	}
	return undefined;
}

function parseCountrycode(countrycodeevent) {
	if (typeof(countrycodeevent) !== 'undefined') {
		return countrycodeevent.properties.countrycode;
	}
	return undefined;
}

function parseEventUrl(urlevent) {
	var eventid = parseEventId(urlevent);
	var countrycode = parseCountrycode(urlevent);
	var country = countries[countrycode];
	return "https://" + country.url + "/" + eventid;
}

function parseSeriesId(seriesidevent) {
	return seriesidevent.properties.seriesid;
}

Array.prototype.getUnique = function() {
	var o = {}, a = []
	for (var i = 0; i < this.length; i++) o[this[i]] = 1
	for (var e in o) a.push(e)
	return a
};

navigator.geolocation.getCurrentPosition(function(data) {
	position = data;
	load();
}, function(error) {
	load();
});

$(document).ready(function() {
	initMap();
	initOptions();
	centreMap();
	init();
});

function initOptions() {
	options = JSON.parse(Cookies.get('options') || '{}');
}

function initMap() {
	mymap = L.map('mapid', {
		fullscreenControl: true,
		zoomControl: false,
		maxBounds: new L.LatLngBounds( new L.LatLng(-90, -180), new L.LatLng(90, 180)),
		minZoom: 2,
	});

	L.control.zoom({
		position:'topright'
	}).addTo(mymap);

	addAthleteControl();

	markerGroup = L.featureGroup().addTo(mymap);

	L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
		maxZoom: 19,
		attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a>'
	}).addTo(mymap);

	mymap.on('contextmenu', function (eventData) { window.location.hash ='#25-'+eventData.latlng.lat + ',' + eventData.latlng.lng; });
}

function addAthleteControl() {
	var AthleteControl = L.Control.extend({
		options: { position: 'topleft' },
		onAdd: function() {
			var container = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
			var link = L.DomUtil.create('a', '', container);
			link.href = '#';
			link.title = 'Change Athlete ID';
			link.setAttribute('role', 'button');
			link.innerHTML = '<i class="fas fa-user" style="line-height: inherit;"></i>';
			L.DomEvent.disableClickPropagation(container);
			L.DomEvent.on(link, 'click', function(e) {
				L.DomEvent.preventDefault(e);
				promptForAthleteId();
			});
			return container;
		}
	});
	mymap.addControl(new AthleteControl());
}

function promptForAthleteId() {
	var current = typeof(options.athleteId) === 'string' ? 'A' + options.athleteId : '';
	var entered = window.prompt('Enter Athlete ID (leave blank to clear)', current);
	if (entered === null) {
		return;
	}

	entered = entered.trim();
	if (entered.toUpperCase().startsWith('A')) {
		entered = entered.substring(1);
	}

	if (entered === '') {
		delete options.athleteId;
	} else if (/^[0-9]+$/.test(entered)) {
		options.athleteId = entered;
	} else {
		toastr.error('Invalid Athlete ID: ' + entered);
		return;
	}

	// store at the site root so it matches the cookie written by /option/
	var pathArray = window.location.pathname.split('/');
	var path = pathArray.splice(0, pathArray.length - 2).join('/') + '/';
	Cookies.set('options', JSON.stringify(options), { expires: 3650, path: path, secure: true });

	load();
}

function centreMap() {
	if (position) {
		// centre the map around the user's location
		mymap.fitBounds(
			[
				[position.coords.latitude - 0.01, position.coords.longitude - 0.01],
				[position.coords.latitude + 0.01, position.coords.longitude + 0.01]
			]
		)
	} else {
		// centre on the complete bounds of all UK based parkruns
		mymap.fitBounds(
			[
				[49.095026, -7.742293],
				[60.258081000000004, 1.847338]
			]
		);
	}
}

function addDoneMarker(latitude, longitude, name, $event) {
	var markerIcon = L.ExtraMarkers.icon({
		markerColor: 'green-light',
		icon: 'fa-check',
		prefix: 'fa'
	});
	addMarker(markerIcon, latitude, longitude, name, $event);
}

function addIndexMarker(index, addIndexMarkerLatitude, addIndexMarkerLongitude, name, iconColour, $event) {
	var markerIcon = L.ExtraMarkers.icon({
		markerColor: iconColour,
		icon: 'fa-number',
		number: index
	});
	addMarker(markerIcon, addIndexMarkerLatitude, addIndexMarkerLongitude, name, $event);
}

function geohashEncode(lat, lon, precision = 9) {
  const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';
  let latRange = [-90, 90], lonRange = [-180, 180];
  let hash = '', bit = 0, ch = 0, even = true;

  while (hash.length < precision) {
    if (even) {
      const mid = (lonRange[0] + lonRange[1]) / 2;
      if (lon > mid) { ch |= (1 << (4 - bit)); lonRange[0] = mid; }
      else lonRange[1] = mid;
    } else {
      const mid = (latRange[0] + latRange[1]) / 2;
      if (lat > mid) { ch |= (1 << (4 - bit)); latRange[0] = mid; }
      else latRange[1] = mid;
    }
    even = !even;
    if (bit < 4) bit++;
    else { hash += BASE32[ch]; bit = 0; ch = 0; }
  }
  return hash;
}

function metOfficeForecastUrl(lat, lon) {
  return `https://weather.metoffice.gov.uk/forecast/${geohashEncode(lat, lon)}`;
}

function addMarker(icon, latitude, longitude, name, $event) {
	var marker = L.marker([latitude, longitude], { icon: icon});
	var markerContent;

	if (typeof($event) !== 'undefined') {
		var eventUrl = parseEventUrl($event);
		markerContent = '<strong><a target="_blank" href="'+eventUrl+'/">'+ name+'</a></strong><br />';
		markerContent += '<a target="_blank" href="'+eventUrl+'/course/">Course page</a><br />';
		markerContent += '<a target="_blank" href="'+eventUrl+'/futureroster/">Future Roster</a><br />';
		markerContent += '<a target="_blank" href="'+eventUrl+'/results/eventhistory/">Event History</a><br />';
		markerContent += '<a target="_blank" href="https://www.google.com/maps/dir/?api=1&destination='+latitude+','+longitude+'">Directions</a><br />';
		markerContent += '<a target="_blank" href="' + metOfficeForecastUrl(latitude, longitude) + '">Weather Forecast</a><br />';
		markerContent += '<a target="_blank" href="https://www.facebook.com/search/top/?q='+ encodeURIComponent(name) + '&epa=SEARCH_BOX">Facebook</a><br />';
		markerContent += '<a target="_blank" href="https://www.youtube.com/results?search_query=' + encodeURIComponent(name) + '">YouTube</a>';
	} else if (typeof(name) !== 'undefined') {
		markerContent = name;
	}

	// vegan
	{
		if (typeof(markerContent) !== 'undefined') {
			markerContent += '<br />';
		}
		markerContent += '<a target="_blank" href="https://www.happycow.net/searchmap?lat='+latitude+'&lng='+longitude+'&vegan=true">Local vegan food</a>';
	}

	// national trust
	{
		if (typeof(markerContent) !== 'undefined') {
			markerContent += '<br />';
		}
		markerContent += '<a target="_blank" href="https://www.nationaltrust.org.uk/search?type=place&lat='+latitude+'&lon='+longitude+'&view=map">National Trust venues</a>';
		markerContent += '<br />';
		markerContent += '<a target="_blank" href="https://www.nationaltrust.org.uk/search?type=place&lat='+latitude+'&lon='+longitude+'&filter=houses-and-buildings&view=map">National Trust houses</a>';
	}

	// premier inn
	{
		if (typeof(markerContent) !== 'undefined') {
			markerContent += '<br />';
		}
		markerContent += '<a target="_blank" href="https://www.premierinn.com/gb/en/search.html?&LOCATION=' + latitude + ',' + longitude + '">Local Premier Inns</a>';
	}

	// pitch up
	{
		if (typeof(markerContent) !== 'undefined') {
			markerContent += '<br />';
		}
		markerContent += '<a target="_blank" href="https://www.pitchup.com/search/?sort=&lat=' + latitude + '&lng=' + longitude + '&facet=toilet-block&facet=adults-only&facet=shower-available&within=40&q=&type=4&adults=2&children=0">Tent site</a>'
	}

	marker.bindPopup(markerContent);
	marker.addTo(markerGroup);
}

function displayEvents(closest) {
	if (isNaN(closest)) {
		var indexOf = closest.indexOf('-');
		var closestLongLat = closest.substring(indexOf+1).split(',');
		closestLatitude = closestLongLat[0];
		closestLongitude = closestLongLat[1];
		delete closestLongLat;
		closest = closest.substring(0, indexOf);
	} else {
		if (position === undefined) {
			closest = 0;
			closestLatitude = 0;
			closestLongitude = 0;
		} else {
			closest = parseInt(closest);
			closestLatitude = position.coords.latitude;
			closestLongitude = position.coords.longitude;
		}
	}

	var eventIds = [];
	var eventDistances = [];
	var closestEventDistances = [];

	for (var e = 0; e < events.length; e++) {
		var event = events[e];
		var parsedLatitude = parseLatitude(event);
		var parsedLongitude = parseLongitude(event);
		var distance = getDistanceFromLatLonInKm(parsedLatitude, parsedLongitude, closestLatitude, closestLongitude);
		eventDistances.push({'id': parseEventId(event), 'distance': distance });
	};

	closestEventDistances = eventDistances.sort(function(a, b){return a.distance-b.distance});
	delete eventDistances;

	for (var i=0; i< closestEventDistances.length; i++) {
		eventIds.push(closestEventDistances[i].id);
	}
	delete closestEventDistances;

	if (typeof(options.athleteId) === 'string') {
		if (typeof(athleteData[options.athleteId]) === 'undefined') {
			$.ajax({
				url: '../athletes/' + options.athleteId + '.json',
				async: false,
			}).done(function(data) {
				athleteData[options.athleteId] = data;
			}).fail(function() {
				toastr.warning('No data found for athlete A' + options.athleteId);
			});
		}
	}

	var displayedEvents = 0;
	var completedEvents = 0;
	eventIds.forEach(function(eventId) {
		if (displayedEvents < closest) {
			var matchedEvent;
			events.forEach(function(event) {
				var parsedEventId = parseEventId(event);
				var seriesid = parseSeriesId(event);
				if (seriesid === 1 && parsedEventId === eventId) {
					matchedEvent = event;
					return;
				}
			});

			if (typeof(matchedEvent) !== 'undefined') {
				var eventName = parseName(matchedEvent);
				var display = false;

				if (typeof(options.athleteId) === 'undefined' || typeof(athleteData) === 'undefined' || typeof(athleteData[options.athleteId]) == 'undefined') {
					display = true;
				} else if (!athleteData[options.athleteId].includes(parseEventId(matchedEvent))) {
					display = true;
				} else {
					addDoneMarker(parseLatitude(matchedEvent), parseLongitude(matchedEvent), eventName, matchedEvent);
					completedEvents++;
				}

				if (display) {
					addIndexMarker(++displayedEvents, parseLatitude(matchedEvent), parseLongitude(matchedEvent), eventName, iconColours[(displayedEvents - 1) % iconColours.length], matchedEvent);
					console.info("index event " + displayedEvents + " " + eventName);
				}
			}
		}
	});

	console.info("Completed " + completedEvents + " parkruns within " + closest + " closest events distance.");

	var markerIcon = L.icon({
		iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
		shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
		iconSize: [25, 41],
		iconAnchor: [12, 41],
		popupAnchor: [1, -34],
		shadowSize: [41, 41]
	});

	var marker = L.marker([closestLatitude, closestLongitude], { icon: markerIcon});
	marker.addTo(markerGroup);

	mymap.fitBounds(markerGroup.getBounds());
}

function getDistanceFromLatLonInKm(lat1,lon1,lat2,lon2) {
	var R = 6371; // Radius of the earth in km
	var dLat = deg2rad(lat2-lat1); // deg2rad below
	var dLon = deg2rad(lon2-lon1);
	var a =
		Math.sin(dLat/2) * Math.sin(dLat/2) +
		Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
		Math.sin(dLon/2) * Math.sin(dLon/2);
	var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
	var d = R * c; // Distance in km
	return d;
}

function deg2rad(deg) {
	return deg * (Math.PI/180)
}

function load() {
	// Guard against being called before the events data has arrived
	// (e.g. from the geolocation callback firing before the fetch resolves).
	if (typeof(events) === 'undefined') {
		return;
	}

	$(document).ready(function() {
		markerGroup.clearLayers();
		var hash = decodeURIComponent(window.location.hash);
		var closest = hash.substring(1);
		displayEvents(closest);
	});
}

function init() {
	$(window).bind( 'hashchange', function(event) {
		load();
	});

	fetch('https://snowy-wood-82b6.dave-sowerby.workers.dev/events')
		.then(r => r.json())
		.then(data => {
			events = data.events.features;
			countries = data.countries;
			load();
		});
}
