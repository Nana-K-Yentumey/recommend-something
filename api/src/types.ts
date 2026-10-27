export type Kind = "movie" | "series" | "anime" | "manga" | "book";

export interface Recommendation {
  kind: Kind;
  id: string;
  title: string;
  year: number | null;
  overview: string;
  rating: number | null;
  imageUrl: string | null;
  where: {
    region: string;
    link: string | null;
    stream: string[];
    rent: string[];
    buy: string[];
  } | null;
  attribution: string[];
}
