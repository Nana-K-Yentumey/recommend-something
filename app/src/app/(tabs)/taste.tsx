import { router } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Chip } from "@/components/chip";
import { ConfirmLink } from "@/components/confirm-link";
import { ListLink } from "@/components/list-link";
import { fetchServices, type StreamingService } from "@/lib/api";
import { clearHistory } from "@/lib/history";
import { hasStreamingInfo, regionName } from "@/lib/regions";
import {
  ALL_TYPES,
  genresFor,
  resetTaste,
  updateTaste,
  useActiveRegion,
  useTaste,
} from "@/lib/taste";
import { colors, space, type } from "@/lib/theme";

const PLURALS = {
  movie: "movies",
  series: "series",
  anime: "anime",
  manga: "manga",
  comic: "comics",
  book: "books",
};

/** Adds the value to the list, or removes it if it is already there. */
function toggled<Value>(values: Value[], value: Value): Value[] {
  return values.includes(value) ? values.filter((entry) => entry !== value) : [...values, value];
}

export default function TasteScreen() {
  const taste = useTaste();
  const region = useActiveRegion();
  const watchesFilms = taste.types.includes("movie") || taste.types.includes("series");

  function toggleType(value: (typeof ALL_TYPES)[number]) {
    const types = toggled(taste.types, value);
    // With nothing chosen there would be nothing to pick from.
    if (types.length === 0) return;
    // A genre whose chip is gone could no longer be turned off.
    const possible = genresFor(types);
    updateTaste({ types, genres: taste.genres.filter((genre) => possible.includes(genre)) });
  }

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="what do you like?" hint="Turn off what you never want to be shown.">
          {ALL_TYPES.map((value) => (
            <Chip
              key={value}
              label={PLURALS[value]}
              selected={taste.types.includes(value)}
              onPress={() => toggleType(value)}
            />
          ))}
        </Section>

        <Section
          title="any favourite genres?"
          hint={
            taste.genres.length > 0
              ? "Picks come from the genres you've chosen."
              : "Leave these off to be shown everything."
          }
        >
          {genresFor(taste.types).map((genre) => (
            <Chip
              key={genre}
              label={genre.toLowerCase()}
              selected={taste.genres.includes(genre)}
              onPress={() => updateTaste({ genres: toggled(taste.genres, genre) })}
            />
          ))}
        </Section>

        {watchesFilms && (
          <Section
            title="where do you watch?"
            hint="Movies and series will only come from the services you choose. Anime isn't filtered."
          >
            {hasStreamingInfo(region) ? (
              <Services
                key={region}
                region={region}
                chosen={taste.onlyMyServices ? taste.services : []}
              />
            ) : (
              <ListLink
                label="There's no streaming information for your region. Choose another?"
                icon="details"
                onPress={() => router.push("/region")}
              />
            )}
          </Section>
        )}

        <View style={styles.links}>
          <ListLink
            label="region"
            value={regionName(region)}
            icon="details"
            onPress={() => router.push("/region")}
          />
          <ListLink label="about and credits" icon="details" onPress={() => router.push("/about")} />
          <ConfirmLink
            label="reset my taste"
            question="tap again to reset types, genres and services"
            done="taste reset"
            onConfirm={resetTaste}
          />
          <ConfirmLink
            label="clear history"
            question="tap again to forget everything you've seen or hidden"
            done="history cleared"
            onConfirm={clearHistory}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.hint}>{hint}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

/** The region's streaming services. Mount it again (by key) for another region. */
function Services({ region, chosen }: { region: string; chosen: StreamingService[] }) {
  const [services, setServices] = useState<StreamingService[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    fetchServices(region).then(
      (found) => {
        if (!current) return;
        setServices(found);
        setProblem(null);
      },
      () => current && setProblem("Couldn't load the services. Tap to retry.")
    );
    return () => {
      current = false;
    };
  }, [region, attempt]);

  function toggle(service: StreamingService) {
    const without = chosen.filter((entry) => entry.id !== service.id);
    const next = without.length === chosen.length ? [...chosen, service] : without;
    updateTaste({ services: next, onlyMyServices: next.length > 0 });
  }

  // Chosen services stay visible, and can be turned off, if the list fails to load.
  const listed = [
    ...services,
    ...chosen.filter((entry) => !services.some((service) => service.id === entry.id)),
  ];
  return (
    <>
      {listed.map((service) => (
        <Chip
          key={service.id}
          label={service.name}
          selected={chosen.some((entry) => entry.id === service.id)}
          onPress={() => toggle(service)}
        />
      ))}
      {listed.length === 0 && !problem && <Text style={styles.hint}>Loading services…</Text>}
      {problem && (
        <ListLink
          label={problem}
          onPress={() => setAttempt((count) => count + 1)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.lg, paddingBottom: space.xxl, gap: space.xxl },
  section: { gap: space.xs },
  title: { ...type.title, color: colors.text },
  hint: { ...type.label, color: colors.textSecondary },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.md },
  links: { gap: space.xs },
});
