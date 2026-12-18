package com.dhukka.nightbus;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.Reader;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Nepal's bus roads, read from roads.txt. No Android code in here, so it can be tested on any computer. Same maths as web/engine.js. */
final class RoadNet {
    static final class Place { int i; String id, en, ne; double lat, lon; }

    static final class Road { int i, a, b; double km, slow, typ, y0 = 99, y1 = -99, x0 = 999, x1 = -999; double[] y, x, cum; }

    static final class Snap { Road r; double s, off, score; }

    static final class Plan { double[] w, km, hr; int[] next; Snap pin; boolean big; int dest = -1; double lat, lon; }

    static final class Left { double w, km, hr; int to; }

    final List<Place> places = new ArrayList<>();
    final List<Road> roads = new ArrayList<>();
    private final List<List<Road>> adj = new ArrayList<>();

    RoadNet(Reader in) throws IOException {
        BufferedReader br = new BufferedReader(in);
        for (String line; (line = br.readLine()) != null; ) {
            String[] c = line.split("\t", -1);
            if (c[0].equals("P")) {
                Place p = new Place();
                p.i = places.size(); p.id = c[1]; p.en = c[2]; p.ne = c[3]; p.lat = Double.parseDouble(c[4]); p.lon = Double.parseDouble(c[5]);
                places.add(p); adj.add(new ArrayList<Road>());
            } else if (c[0].equals("R")) {
                Road r = new Road();
                r.i = roads.size(); r.a = Integer.parseInt(c[1]); r.b = Integer.parseInt(c[2]); r.km = Double.parseDouble(c[3]); r.slow = Double.parseDouble(c[4]);
                shape(r, c[5]); roads.add(r); adj.get(r.a).add(r); adj.get(r.b).add(r);
            }
        }
    }

    private void shape(Road r, String s) {
        Place a = places.get(r.a), b = places.get(r.b);
        List<double[]> pts = new ArrayList<>(); pts.add(new double[]{a.lat, a.lon});
        for (int i = 0, la = 0, lo = 0; i < s.length(); ) {
            int[] d = new int[2];
            for (int k = 0; k < 2; k++) { int v = 0, sh = 0, c; do { c = s.charAt(i++) - 63; v |= (c & 31) << sh; sh += 5; } while (c >= 32); d[k] = (v & 1) != 0 ? ~(v >> 1) : v >> 1; }
            la += d[0]; lo += d[1]; pts.add(new double[]{la / 1e4, lo / 1e4});
        }
        pts.add(new double[]{b.lat, b.lon});
        int n = pts.size(); r.y = new double[n]; r.x = new double[n]; r.cum = new double[n];
        for (int j = 0; j < n; j++) {
            r.y[j] = pts.get(j)[0]; r.x[j] = pts.get(j)[1]; if (j > 0) r.cum[j] = r.cum[j - 1] + dist(r.y[j - 1], r.x[j - 1], r.y[j], r.x[j]);
            r.y0 = Math.min(r.y0, r.y[j]); r.y1 = Math.max(r.y1, r.y[j]); r.x0 = Math.min(r.x0, r.x[j]); r.x1 = Math.max(r.x1, r.x[j]);
        }
        double f = r.km / r.cum[n - 1]; for (int j = 0; j < n; j++) r.cum[j] *= f;
        double twist = r.km / dist(a.lat, a.lon, b.lat, b.lon); r.typ = twist >= 1.6 ? 24 : twist >= 1.25 ? 32 : 42;
    }

    static double dist(double a, double b, double c, double d) {
        double k = Math.PI / 180, p = Math.sin((c - a) * k / 2), q = Math.sin((d - b) * k / 2);
        return 12742 * Math.asin(Math.sqrt(p * p + Math.cos(a * k) * Math.cos(c * k) * q * q));
    }

    /** Nearest point on a known road. prev keeps us on the same road when two run side by side. */
    Snap snap(double lat, double lon, Road prev) {
        double kx = Math.cos(lat * Math.PI / 180) * 111.32, ky = 111.32; Snap best = null;
        for (Road r : roads) {
            double dx = Math.max(Math.max(r.x0 - lon, 0), lon - r.x1) * kx, dy = Math.max(Math.max(r.y0 - lat, 0), lat - r.y1) * ky;
            boolean near = prev != null && (r == prev || r.a == prev.a || r.a == prev.b || r.b == prev.a || r.b == prev.b);
            double extra = prev == null || r == prev ? 0 : near ? 0.05 : 0.6;
            if (best != null && Math.hypot(dx, dy) + extra >= best.score) continue;
            for (int j = 1; j < r.y.length; j++) {
                double ax = (r.x[j - 1] - lon) * kx, ay = (r.y[j - 1] - lat) * ky, ux = (r.x[j] - r.x[j - 1]) * kx, uy = (r.y[j] - r.y[j - 1]) * ky, l = ux * ux + uy * uy;
                double t = l > 0 ? Math.max(0, Math.min(1, -(ax * ux + ay * uy) / l)) : 0, off = Math.hypot(ax + t * ux, ay + t * uy), score = off + extra;
                if (best == null || score < best.score) { best = new Snap(); best.r = r; best.s = r.cum[j - 1] + t * (r.cum[j] - r.cum[j - 1]); best.off = off; best.score = score; }
            }
        }
        return best;
    }

    Plan plan(int dest, double lat, double lon, boolean big) {
        int n = places.size(); Plan p = new Plan(); p.big = big; p.dest = dest; p.w = new double[n]; p.km = new double[n]; p.hr = new double[n]; p.next = new int[n];
        Arrays.fill(p.w, Double.POSITIVE_INFINITY); Arrays.fill(p.next, -1); boolean[] done = new boolean[n];
        if (dest >= 0) { p.w[dest] = 0; p.lat = places.get(dest).lat; p.lon = places.get(dest).lon; }
        else {
            p.lat = lat; p.lon = lon; p.pin = snap(lat, lon, null); Road r = p.pin.r; double s = p.pin.s, c = cost(p, r);
            p.w[r.a] = s * c; p.km[r.a] = s; p.hr[r.a] = s / r.typ; p.w[r.b] = (r.km - s) * c; p.km[r.b] = r.km - s; p.hr[r.b] = (r.km - s) / r.typ;
        }
        while (true) {
            int u = -1; for (int i = 0; i < n; i++) if (!done[i] && p.w[i] < Double.POSITIVE_INFINITY && (u < 0 || p.w[i] < p.w[u])) u = i;
            if (u < 0) break; done[u] = true;
            for (Road r : adj.get(u)) { int v = r.a == u ? r.b : r.a; double c = p.w[u] + r.km * cost(p, r); if (c < p.w[v]) { p.w[v] = c; p.km[v] = p.km[u] + r.km; p.hr[v] = p.hr[u] + r.km / r.typ; p.next[v] = u; } }
        }
        return p;
    }

    private static double cost(Plan p, Road r) { return p.big ? r.slow : 1; }

    /** What is left from a spot on a road: real km, typical hours, route cost, and which end we are heading for. */
    Left left(Plan p, Road r, double s) {
        double c = cost(p, r), viaA = p.w[r.a] + s * c, viaB = p.w[r.b] + (r.km - s) * c; Left o = new Left();
        if (viaA <= viaB) { o.w = viaA; o.km = p.km[r.a] + s; o.hr = p.hr[r.a] + s / r.typ; o.to = r.a; }
        else { o.w = viaB; o.km = p.km[r.b] + r.km - s; o.hr = p.hr[r.b] + (r.km - s) / r.typ; o.to = r.b; }
        if (p.pin != null && p.pin.r == r) { double d = Math.abs(s - p.pin.s); if (d * c <= o.w) { o.w = d * c; o.km = d; o.hr = d / r.typ; o.to = -1; } }
        return o;
    }
}
