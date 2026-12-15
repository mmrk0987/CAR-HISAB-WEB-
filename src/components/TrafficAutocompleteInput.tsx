import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { MapPin, RotateCw, Search, X } from 'lucide-react';
import type { AppLanguage } from '../types/carHisab';
import { checkAndNotifyMapsQuotaError } from '../services/trafficMonitor';

interface SelectedDestination {
  name: string;
  address: string;
  location: { lat: number; lng: number };
}

interface TrafficAutocompleteInputProps {
  language: AppLanguage;
  originBias?: { lat: number; lng: number } | null;
  selectedLabel: string;
  onSelectDestination: (dest: SelectedDestination) => void;
  onClearDestination: () => void;
}

export function TrafficAutocompleteInput({
  language,
  originBias,
  selectedLabel,
  onSelectDestination,
  onClearDestination,
}: TrafficAutocompleteInputProps) {
  const isBn = language === 'BANGLA';
  const placesLib = useMapsLibrary('places');

  const [queryText, setQueryText] = useState(selectedLabel);
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    if (selectedLabel) {
      skipNextFetchRef.current = true;
      setQueryText(selectedLabel);
      setSuggestions([]);
      setIsOpen(false);
    }
  }, [selectedLabel]);

  const trimmed = queryText.trim();
  const biasLat = originBias ? Number(originBias.lat.toFixed(2)) : 0;
  const biasLng = originBias ? Number(originBias.lng.toFixed(2)) : 0;

  useEffect(() => {
    if (!placesLib) return;
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }

    if (trimmed.length < 2) {
      lastFetchedKeyRef.current = null;
      setSuggestions([]);
      setErrorMsg(null);
      setIsLoading(false);
      return;
    }

    const requestKey = `${trimmed}::${biasLat},${biasLng}::${retryCount}`;
    if (lastFetchedKeyRef.current === requestKey) return;

    let cancelled = false;
    let completed = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      const req: google.maps.places.AutocompleteRequest = {
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        ...(biasLat !== 0 || biasLng !== 0
          ? {
              locationBias: {
                center: { lat: biasLat, lng: biasLng },
                radius: 50000,
              },
            }
          : {}),
      };

      setIsLoading(true);
      setErrorMsg(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions(req)
        .then((res) => {
          if (cancelled) return;
          completed = true;
          setSuggestions(res.suggestions ?? []);
          setIsOpen(true);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          completed = true;
          checkAndNotifyMapsQuotaError(err);
          setSuggestions([]);
          setIsLoading(false);
          setErrorMsg(
            isBn
              ? 'ঠিকানা খুঁজতে সমস্যা হয়েছে। আবার চেষ্টা করুন।'
              : 'Could not load place suggestions.',
          );
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!completed && lastFetchedKeyRef.current === requestKey) {
        lastFetchedKeyRef.current = null;
        setIsLoading(false);
      }
    };
  }, [placesLib, trimmed, biasLat, biasLng, retryCount, isBn]);

  const handleSelect = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const pred = suggestion.placePrediction;
      const place = pred.toPlace();
      try {
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });
        const loc = place.location;
        if (!loc) return;

        const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        const label = place.displayName || pred.text.text || '';

        skipNextFetchRef.current = true;
        setQueryText(label);
        setSuggestions([]);
        setIsOpen(false);
        sessionTokenRef.current = null;
        lastFetchedKeyRef.current = null;

        onSelectDestination({
          name: label,
          address: place.formattedAddress || label,
          location: { lat, lng },
        });
      } catch (err: unknown) {
        checkAndNotifyMapsQuotaError(err);
        setErrorMsg(
          isBn ? 'গন্তব্যের লোকেশন পাওয়া যায়নি।' : 'Failed to load destination coordinates.',
        );
      }
    },
    [isBn, onSelectDestination, placesLib],
  );

  const handleClear = useCallback(() => {
    setQueryText('');
    setSuggestions([]);
    setErrorMsg(null);
    setIsOpen(false);
    sessionTokenRef.current = null;
    lastFetchedKeyRef.current = null;
    onClearDestination();
  }, [onClearDestination]);

  return (
    <div className="relative w-full">
      <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 dark:border-neutral-700 dark:bg-neutral-900">
        <Search className="h-4 w-4 shrink-0 text-neutral-500" />
        <input
          type="text"
          value={queryText}
          onChange={(e) => {
            setQueryText(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          placeholder={
            isBn
              ? 'গন্তব্য লিখুন (যেমন: মতিঝিল, এয়ারপোর্ট, চট্টগ্রাম)... এন্টার প্রেস করুন'
              : 'Search destination... press Enter to select'
          }
          aria-label={isBn ? 'গন্তব্য খুঁজুন' : 'Search destination'}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && suggestions.length > 0) {
              e.preventDefault();
              void handleSelect(suggestions[0]);
            }
          }}
          className="w-full bg-transparent py-2.5 text-sm font-medium text-black outline-none placeholder:text-neutral-400 dark:text-white dark:placeholder:text-neutral-500"
        />
        {isLoading && (
          <RotateCw className="h-4 w-4 shrink-0 animate-spin text-neutral-400" />
        )}
        {queryText && (
          <button
            type="button"
            onClick={handleClear}
            aria-label={isBn ? 'মুছুন' : 'Clear destination'}
            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-black dark:hover:bg-neutral-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => {
              lastFetchedKeyRef.current = null;
              setErrorMsg(null);
              setRetryCount((c) => c + 1);
            }}
            className="shrink-0 font-bold underline"
          >
            {isBn ? 'আবার চেষ্টা' : 'Retry'}
          </button>
        </div>
      )}

      {isOpen && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-neutral-200 bg-white py-1 shadow-xl dark:border-neutral-800 dark:bg-neutral-950">
          {suggestions.map((suggestion) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => {
                    void handleSelect(suggestion);
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition hover:bg-neutral-100 dark:hover:bg-neutral-900"
                >
                  <MapPin className="h-4 w-4 shrink-0 text-neutral-500" />
                  <span className="truncate font-medium text-black dark:text-white">
                    {pred.text.text}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
