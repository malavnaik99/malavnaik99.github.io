// Sunrise and sunset for the free parking finder (/free-parking/): the time, in Irish time, and the compass direction
// the sun rises and sets in, for any place in Ireland. NOAA's solar calculation (gml.noaa.gov/grad/solcalc/calcdetails.html), worked out
// in the visitor's browser: no service is asked and nothing is sent. Accurate to about a minute.
// Self-test (the deploy runs it):   node assets/sun.js --test
(function (root) {
  var R = Math.PI / 180, ZENITH = 90.833; // the sun's centre 0.833° below the horizon: refraction plus its radius
  var DAY = 86400000, WORDS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];

  // Where the sun is at the given Julian century: [declination°, equation of time in minutes].
  function solar(t) {
    var L0 = (280.46646 + t * (36000.76983 + 0.0003032 * t)) % 360;
    var M = 357.52911 + t * (35999.05029 - 0.0001537 * t), e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
    var C = Math.sin(M * R) * (1.914602 - t * (0.004817 + 0.000014 * t)) + Math.sin(2 * M * R) * (0.019993 - 0.000101 * t) + Math.sin(3 * M * R) * 0.000289;
    var omega = 125.04 - 1934.136 * t, lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega * R);
    var eps = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(omega * R);
    var decl = Math.asin(Math.sin(eps * R) * Math.sin(lambda * R)) / R, y = Math.pow(Math.tan(eps * R / 2), 2);
    var eq = 4 / R * (y * Math.sin(2 * L0 * R) - 2 * e * Math.sin(M * R) + 4 * e * y * Math.sin(M * R) * Math.cos(2 * L0 * R) -
      0.5 * y * y * Math.sin(4 * L0 * R) - 1.25 * e * e * Math.sin(2 * M * R));
    return [decl, eq];
  }
  function century(ms) { return (ms / DAY + 2440587.5 - 2451545) / 36525; }

  // Sunrise or sunset (sign -1 or +1) on the UTC day starting at day0 (ms): [Date, azimuth°], or null if the sun
  // doesn't cross the horizon that day (never in Ireland). Worked out twice, the second time for the event's own moment.
  function event(day0, lat, lon, sign) {
    var ms = day0 + DAY / 2;
    for (var i = 0; i < 2; i++) {
      var s = solar(century(ms)), c = Math.cos(ZENITH * R) / (Math.cos(lat * R) * Math.cos(s[0] * R)) - Math.tan(lat * R) * Math.tan(s[0] * R);
      if (c < -1 || c > 1) return null;
      ms = day0 + (720 - 4 * lon - s[1] + sign * 4 * Math.acos(c) / R) * 60000;
    }
    var h = (90 - ZENITH) * R, d = solar(century(ms))[0] * R;
    var az = Math.acos((Math.sin(d) - Math.sin(lat * R) * Math.sin(h)) / (Math.cos(lat * R) * Math.cos(h))) / R;
    return [new Date(ms), sign < 0 ? az : 360 - az];
  }

  // The Irish calendar date of a moment, as midnight UTC of that date (ms).
  function irishDay(when) {
    var p = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Dublin", year: "numeric", month: "2-digit", day: "2-digit" }).format(when).split("-");
    return Date.UTC(+p[0], +p[1] - 1, +p[2]);
  }

  var Sun = {
    // Sunrise and sunset on the Irish calendar day of `when`: {rise: Date, riseAz, set: Date, setAz} (azimuths in degrees).
    day: function (when, lat, lon) {
      var d = irishDay(when), r = event(d, lat, lon, -1), s = event(d, lat, lon, 1);
      return r && s ? { rise: r[0], riseAz: r[1], set: s[0], setAz: s[1] } : null;
    },
    // The next sunrise and the next sunset after `now` (today's, or tomorrow's once it has passed), plus today's
    // and whether the sun is up: {rise: {at, az, tomorrow}, set: {...}, today, up}.
    next: function (now, lat, lon) {
      // Tomorrow is the next date, not 24 hours on: the night before the spring clock change, that would skip a day.
      var today = Sun.day(now, lat, lon), tomorrow = Sun.day(new Date(irishDay(now) + 1.5 * DAY), lat, lon);
      function pick(k) { var t = today[k] > now; return { at: (t ? today : tomorrow)[k], az: (t ? today : tomorrow)[k + "Az"], tomorrow: !t }; }
      return { rise: pick("rise"), set: pick("set"), today: today, up: now >= today.rise && now < today.set };
    },
    // "south-west" for 225: the nearest of eight compass points.
    compass: function (az) { return WORDS[Math.round(((az % 360) + 360) % 360 / 45) % 8]; },
    // Whether a view facing the given compass ranges ([[from, to], …], clockwise) takes in direction az.
    faces: function (az, ranges) {
      return (ranges || []).some(function (r) { return r[0] <= r[1] ? az >= r[0] && az <= r[1] : az >= r[0] || az <= r[1]; });
    },
    // "16:08" in Irish time, to the nearest minute.
    clock: function (d) {
      return new Intl.DateTimeFormat("en-IE", { timeZone: "Europe/Dublin", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(Math.round(d / 60000) * 60000));
    }
  };
  root.Sun = Sun;

  if (typeof module !== "undefined" && typeof process !== "undefined" && process.argv.indexOf("--test") > -1) {
    var assert = require("assert"), fails = 0;
    // [place, lat, lon, Irish date, sunrise, sunset (Irish time), sunrise azimuth, sunset azimuth], from the Astral
    // library (astral 3.2, the same 0.833° horizon). Its Dublin day on 21 Dec 2026, 7 h 29 min, matches published tables.
    var REF = [
      ["Dublin", 53.3498, -6.2603, "2026-06-21", "04:57:03", "21:56:40", 46.8, 313.2],
      ["Dublin", 53.3498, -6.2603, "2026-12-21", "08:38:34", "16:07:39", 130.4, 229.6],
      ["Galway", 53.2707, -9.0568, "2026-03-29", "07:17:26", "20:05:34", 83.2, 277.1],
      ["Cork", 51.8985, -8.4756, "2026-10-25", "07:16:10", "17:18:54", 108.8, 250.9],
      ["Malin Head", 55.3814, -7.3739, "2027-01-15", "08:47:52", "16:30:13", 127.9, 232.2],
      ["Dingle", 52.1408, -10.2689, "2026-09-01", "06:52:49", "20:28:14", 75.4, 284.2],
      ["Dublin", 53.3498, -6.2603, "2026-12-07", "08:25:49", "16:06:55", 128.7, 231.2]
    ];
    var secs = function (d) {
      var p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Dublin", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(d).split(":");
      return +p[0] * 3600 + +p[1] * 60 + +p[2];
    };
    REF.forEach(function (r) {
      var d = Sun.day(new Date(r[3] + "T12:00:00Z"), r[1], r[2]), hms = function (t) { var x = t.split(":"); return +x[0] * 3600 + +x[1] * 60 + +x[2]; };
      [[d.rise, r[4]], [d.set, r[5]]].forEach(function (p) {
        if (Math.abs(secs(p[0]) - hms(p[1])) > 60) { fails++; console.error("FAIL " + r[0] + " " + r[3] + ": " + secs(p[0]) + "s vs " + p[1]); }
      });
      [[d.riseAz, r[6]], [d.setAz, r[7]]].forEach(function (p) {
        if (Math.abs(p[0] - p[1]) > 0.5) { fails++; console.error("FAIL " + r[0] + " " + r[3] + " azimuth " + p[0].toFixed(1) + " vs " + p[1]); }
      });
    });
    // after today's sunset, the next one is tomorrow's; before sunrise, today's
    var n = Sun.next(new Date("2026-12-07T20:00:00Z"), 53.3498, -6.2603);
    assert(n.set.tomorrow && n.rise.tomorrow && !n.up);
    n = Sun.next(new Date("2026-12-07T06:00:00Z"), 53.3498, -6.2603);
    assert(!n.rise.tomorrow && !n.set.tomorrow && !n.up);
    n = Sun.next(new Date("2026-12-07T12:00:00Z"), 53.3498, -6.2603);
    assert(n.rise.tomorrow && !n.set.tomorrow && n.up);
    // late on the nights the clocks change, "tomorrow" is still the very next day
    [["2027-03-27T23:30:00Z", "2027-03-28"], ["2027-10-30T22:30:00Z", "2027-10-31"]].forEach(function (c) {
      assert.strictEqual(Sun.next(new Date(c[0]), 53.3498, -6.2603).rise.at.toISOString().slice(0, 10), c[1]);
    });
    // the Irish date, not the UTC date, in summer time: 00:30 Irish time on 1 July is still 30 June in UTC
    assert.strictEqual(Sun.day(new Date("2026-06-30T23:30:00Z"), 53.3498, -6.2603).rise.toISOString().slice(0, 10), "2026-07-01");
    assert.strictEqual(Sun.compass(225), "south-west"); assert.strictEqual(Sun.compass(359), "north"); assert.strictEqual(Sun.compass(-90), "west");
    assert(Sun.faces(230, [[225, 315]]) && !Sun.faces(130, [[225, 315]]) && Sun.faces(10, [[300, 60]]) && Sun.faces(130, [[0, 360]]));
    assert(!Sun.faces(230, null) && Sun.faces(100, [[45, 135], [225, 315]]));
    if (fails) { console.error(fails + " sun check(s) failed"); process.exit(1); }
    console.log("Sun self-test passed");
  }
})(typeof window !== "undefined" ? window : globalThis);
