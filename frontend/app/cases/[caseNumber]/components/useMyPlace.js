'use client';

/**
 * Where this person is, for their own eyes: a dot on the map of the pet
 * they are out searching for.
 *
 * Founder, 2026-12-27, of the screen someone has while they search: "i
 * just need quick access to my controls and see my location etc". It is
 * the one place on the site where a person is put on a map, and it is
 * their own phone showing its owner where it is: read from the browser,
 * drawn on this screen, sent nowhere and kept nowhere. Nobody else's place
 * is shown to anyone, and nobody is said to be anywhere (founder,
 * 2026-12-26: "Don't say they are there now FYI unless we are literally
 * tracking its gps").
 *
 * So this file makes no request and writes to no storage, and
 * `__tests__/area-search.test.js` holds it to that.
 *
 * `on`: watched only while it is true (someone holding an area). `start()`
 * asks the browser, which asks the person the first time. A browser that
 * has already said yes is read without a tap.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export const PLACE_PROBLEMS = {
  denied: 'Your browser is not sharing where you are. Allow location for this site to see yourself on the map.',
  unavailable: 'Your place could not be read just now.',
  unsupported: 'This browser cannot show where you are.',
};

export default function useMyPlace(on) {
  const [place, setPlace] = useState(null); // { lat, lng, accuracy }
  const [problem, setProblem] = useState('');
  const [asked, setAsked] = useState(false);
  const watch = useRef(null);

  const stop = useCallback(() => {
    if (watch.current != null && typeof navigator !== 'undefined' && navigator.geolocation) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
  }, []);

  const start = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setAsked(true);
      setProblem(PLACE_PROBLEMS.unsupported);
      return;
    }
    if (watch.current != null) return;
    setAsked(true);
    setProblem('');
    watch.current = navigator.geolocation.watchPosition(
      (pos) => {
        setProblem('');
        setPlace({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
      },
      (err) => {
        // 1: the person, or the browser's settings, said no. Anything else is a reading that did not come.
        setProblem(err?.code === 1 ? PLACE_PROBLEMS.denied : PLACE_PROBLEMS.unavailable);
        if (err?.code === 1) stop();
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    );
  }, [stop]);

  // Off the moment they are no longer out: the area was searched or given back, or the page was left.
  useEffect(() => {
    if (on) return undefined;
    stop();
    setPlace(null);
    setAsked(false);
    setProblem('');
    return undefined;
  }, [on, stop]);
  useEffect(() => stop, [stop]);

  // A browser that has already said yes shows the dot without being asked again.
  useEffect(() => {
    if (!on || watch.current != null || typeof navigator === 'undefined' || !navigator.permissions?.query) return undefined;
    let cancelled = false;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (!cancelled && status.state === 'granted') start();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [on, start]);

  return { place, problem, asked, start };
}
