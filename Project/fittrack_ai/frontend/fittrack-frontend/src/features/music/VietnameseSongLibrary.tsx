import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionCard } from "./MusicParts";
import { findVietnameseSongs, type SongGenre, type SongSource } from "./vietnamese-song-library";

const PAGE_SIZE = 12;

export default function VietnameseSongLibrary({ instrument }: { instrument: SongSource["kind"] }) {
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState<SongGenre | "">("");
  const [kind, setKind] = useState<SongSource["kind"] | "">(instrument);
  const [page, setPage] = useState(0);
  const songs = findVietnameseSongs(query, genre, kind);
  const pages = Math.max(1, Math.ceil(songs.length / PAGE_SIZE));

  return (
    <SectionCard title="Kho bài hát Việt" description="Tìm bài rồi mở nguồn hợp âm hoặc bản nhạc có giai điệu. Bản nhạc tham khảo có thể cần đổi tông để vừa quãng sáo C5.">
      <div className="grid gap-2 sm:grid-cols-3">
        <Input aria-label="Tìm bài hát" placeholder="Tìm cả khi không gõ dấu…" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
        <select aria-label="Thể loại" className="h-10 rounded-xl border bg-background px-2" value={genre} onChange={(event) => { setGenre(event.target.value as SongGenre | ""); setPage(0); }}>
          <option value="">Mọi thể loại</option><option>Dân ca</option><option>Trữ tình</option><option>Nhạc Việt</option>
        </select>
        <select aria-label="Loại nguồn" className="h-10 rounded-xl border bg-background px-2" value={kind} onChange={(event) => { setKind(event.target.value as SongSource["kind"] | ""); setPage(0); }}>
          <option value="">Mọi nguồn</option><option value="guitar">Hợp âm guitar</option><option value="sheet">Bản nhạc tham khảo cho sáo</option>
        </select>
      </div>
      <p role="status" className="text-sm text-muted-foreground">{songs.length} bài phù hợp.</p>
      <ul className="grid gap-2 md:grid-cols-2">
        {songs.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((song) => (
          <li key={song.title} className="min-w-0 rounded-xl border p-3">
            <h3 className="font-medium">{song.title}</h3>
            <p className="mb-1 text-xs text-muted-foreground">{song.genre}</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {song.sources.map((source) => <a key={source.href} className="text-sm underline underline-offset-4" href={source.href} target="_blank" rel="noopener noreferrer">
                {source.kind === "guitar" ? "Hợp âm" : "Bản nhạc"} · {source.label}
              </a>)}
            </div>
          </li>
        ))}
      </ul>
      {songs.length === 0 && <p className="text-sm text-muted-foreground">Thử tên khác hoặc chọn Mọi nguồn.</p>}
      {pages > 1 && <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</Button>
        <span className="text-sm">Trang {page + 1}/{pages}</span>
        <Button type="button" size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Trang sau</Button>
      </div>}
    </SectionCard>
  );
}
