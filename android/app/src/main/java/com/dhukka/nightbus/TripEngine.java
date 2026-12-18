package com.dhukka.nightbus;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Decides when to ring. No Android code in here; same rules as web/engine.js, and tests/parity.sh checks that both agree.
 *
 * The idea that matters: the alarm is booked FIRST, for the earliest time the bus could possibly be close, and every GPS
 * fix only pushes that booking later. If GPS or the app dies, the booking still rings.
 */
final class TripEngine {
    static final long MIN = 60000;
    private static final double SLOWEST = 0.9, FASTEST = 1.7, MARGIN = 0.85;

    static final class Event { final String kind; final long t; final double km; Event(String k, long t, double km) { kind = k; this.t = t; this.km = km; } }

    private static final class Past { long t, stop; double hr, lat, lon; }

    final RoadNet net; final RoadNet.Plan plan, other; int lead; final long started; boolean remind;
    long tFix, book, tMin, t0, still; RoadNet.Road road; int to = -1;
    double km = Double.NaN, hr = Double.NaN, hrMin = Double.NaN, w = Double.NaN, lat = Double.NaN, lon = Double.NaN, direct = Double.NaN;
    double pace = 1.15, wMin = Double.POSITIVE_INFINITY, oMin = Double.POSITIVE_INFINITY, hr0 = Double.NaN, kmMin = Double.POSITIVE_INFINITY; int over; boolean moving, offRoad, arrived, ended;
    private final ArrayDeque<Past> hist = new ArrayDeque<>(); final List<Integer> passed = new ArrayList<>(); final Map<String, Long> rung = new HashMap<>(); final List<Event> events = new ArrayList<>();

    TripEngine(RoadNet net, int dest, double lat, double lon, int lead, boolean big, long now) { this(net, dest, lat, lon, lead, big, now, true); }

    TripEngine(RoadNet net, int dest, double lat, double lon, int lead, boolean big, long now, boolean remind) {
        this.net = net; this.lead = lead; this.remind = remind; plan = net.plan(dest, lat, lon, big); other = net.plan(dest, lat, lon, !big); started = now; tMin = now; t0 = now; book = now + 30 * MIN;
    }

    private void ring(String kind, long t) { if (rung.containsKey(kind) || ended) return; rung.put(kind, t); events.add(new Event(kind, t, km)); }

    /** The person changed how early to be woken: move the booking now, not at the next fix. */
    void rebook() { if (tFix > 0) book = tFix + (long) (Math.max(0, etaFast() - lead) * MIN); }

    private long at(String kind) { Long v = rung.get(kind); return v == null ? 0 : v; }

    double etaLikely() { return hr / Math.max(0.6, pace) * 60; }

    double etaSafe() { return hrMin / Math.min(FASTEST, Math.max(SLOWEST, pace)) * 60 * MARGIN; }

    double etaFast() {
        double avg = tFix - t0 > 20 * MIN ? (hr0 - hr) / ((tFix - t0) / 60.0 / MIN) : 1.15;
        return (Math.min(1, hrMin) / FASTEST + Math.max(0, hrMin - 1) / Math.min(FASTEST, Math.max(1.45, 1.45 * avg))) * 60;
    }

    void fix(long t, double la, double lo, double acc) {
        if (ended || acc > 1500 || (acc > 200 && t - tFix < 3 * MIN)) return;
        if (rung.containsKey("lost") && !rung.containsKey("near")) rung.remove("lost");
        RoadNet.Snap s = net.snap(la, lo, road); RoadNet.Left l = net.left(plan, s.r, s.s), o = net.left(other, s.r, s.s); double dir = RoadNet.dist(la, lo, plan.lat, plan.lon);
        double k = l.km, h = l.hr, hm = Math.min(l.hr, o.hr); offRoad = s.off > 3;
        if (offRoad) { k = Math.min(k + s.off, dir * 1.3); h = hm = k / 30; }
        if (to >= 0 && l.to != to && !offRoad) { RoadNet.Place p = net.places.get(to); if (RoadNet.dist(la, lo, p.lat, p.lon) < 25 && (passed.isEmpty() || passed.get(passed.size() - 1) != to)) passed.add(to); }
        Past last = hist.peekLast();
        if (last != null) { long dt = t - last.t; moving = RoadNet.dist(la, lo, last.lat, last.lon) / (dt / 3600000.0) > 5; last.stop = moving ? 0 : dt; }
        Past now = new Past(); now.t = t; now.hr = h; now.lat = la; now.lon = lo; hist.addLast(now); while (hist.size() > 2 && t - hist.peekFirst().t > 25 * MIN) hist.removeFirst();
        double go = t - hist.peekFirst().t, got = (hist.peekFirst().hr - h) * 60 * MIN; for (Past p : hist) go -= p.stop;
        if (go > 4 * MIN && got > 0) pace = (got + 1.15 * 5 * MIN) / (go + 5 * MIN);
        tFix = t; road = s.r; km = k; hr = h; hrMin = hm; w = l.w; to = l.to; lat = la; lon = lo; direct = dir;
        if (Double.isNaN(hr0)) { hr0 = h; t0 = t; }
        book = t + Math.round(Math.max(0, etaFast() - lead) * MIN);
        if (w < wMin || o.w < oMin) { wMin = Math.min(w, wMin); oMin = Math.min(o.w, oMin); tMin = t; }
        if (km < kmMin) { kmMin = km; over = 0; } else if (kmMin < 4 && km > kmMin + 1.5) over++;
        if (etaSafe() <= lead || dir < 1.5) ring("near", t);
        Long near = rung.get("near");
        if (near != null) { // after the wake-up alarm: about 7 and 5 minutes, then 'your stop is next' at about 2
            double soon = etaSafe(); boolean gap = t - Math.max(near, Math.max(at("soon7"), at("soon5"))) >= MIN;
            if (soon <= 2 || km < 1) { if (gap) ring("soon2", t); }
            else if (remind && !rung.containsKey("soon2") && soon <= 5) { if (gap) ring("soon5", t); }
            else if (remind && !rung.containsKey("soon2") && !rung.containsKey("soon5") && soon <= 7) { if (gap) ring("soon7", t); }
        }
        if (over >= 2 && moving) ring("passed", t);
        if (near == null && w > wMin + 25 && o.w > oMin + 25 && t - tMin > 30 * MIN) ring("wrong", t);
        if (km < 0.8 && !moving) { if (still == 0) still = t; if (t - still > 6 * MIN && near != null) arrived = true; } else still = 0;
    }

    /** Call about twice a minute, GPS or not. */
    void tick(long t, int battery, boolean charging) {
        if (ended) return; boolean near = rung.containsKey("near");
        if (t >= book && t - Math.max(tFix, started) > 4 * MIN && !near) ring("lost", t);
        if (!charging && !near) { if (battery <= 15) ring("battery", t); if (battery <= 6) ring("dying", t); }
    }

    /** Seconds until the next GPS fix is worth paying for. */
    int nextIn() { if (tFix == 0 || rung.containsKey("near")) return 5; double m = etaFast() - lead; return m > 60 ? 120 : m > 25 ? 60 : m > 8 ? 20 : 8; }
}
