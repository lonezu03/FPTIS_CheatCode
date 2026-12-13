export type SongGenre = "Dân ca" | "Trữ tình" | "Nhạc Việt";
export type SongSource = { kind: "guitar" | "sheet"; label: string; href: string };
type Song = { title: string; genre: SongGenre; sources: SongSource[] };

const guitar = (path: string): SongSource => ({ kind: "guitar", label: "Hợp Âm Chuẩn", href: `https://hopamchuan.com/song/${path}` });
const sheet = (path: string): SongSource => ({ kind: "sheet", label: "Trường Ca", href: `https://truongca.com/nhac/${path}` });

// A manually selected index of public source pages; no lyrics, scores, or arrangements are stored.
const folk: [string, string, string?][] = [
  ["Bèo dạt mây trôi", "415-beo-dat-may-troi", "402/beo-dat-may-troi"],
  ["Trống cơm", "6238-trong-com"],
  ["Lý cây đa", "3338-ly-cay-da"],
  ["Qua cầu gió bay", "4786-qua-cau-gio-bay"],
  ["Ba quan mời trầu", "190-ba-quan-moi-trau"],
  ["Cây trúc xinh", "737-cay-truc-xinh"],
  ["Cò lả", "1197-co-la"],
  ["Lý dĩa bánh bò", "3339-ly-dia-banh-bo"],
  ["Lý quạ kêu", "3340-ly-qua-keu"],
  ["Ru con Nam Bộ", "4896-ru-con-nam-bo"],
];
const lyrical: [string, string, string?][] = [
  ["Diễm xưa", "301/diem-xua", "1514-diem-xua"],
  ["Còn tuổi nào cho em", "205/con-tuoi-nao-cho-em"],
  ["Mùa thu cho em", "1244/mua-thu-cho-em"],
  ["Con đường màu xanh", "481/con-duong-mau-xanh"],
  ["Chờ đông", "6083/cho-dong"],
  ["Tình bơ vơ", "4565/tinh-bo-vo"],
  ["Để gió cuốn đi", "1162/de-gio-cuon-di"],
  ["Và con tim đã vui trở lại", "1001/va-con-tim-da-vui-tro-lai"],
  ["Bây giờ tháng mấy", "104/bay-gio-thang-may"],
  ["Nhìn những mùa thu đi", "410/nhin-nhung-mua-thu-di"],
  ["Mẹ yêu con", "2224/me-yeu-con"],
  ["Ngày đá đơm bông", "3331/ngay-da-dom-bong"],
  ["Lời ru quê mẹ Quảng Bình", "37444/loi-ru-que-me-quang-binh"],
  ["Gọi Huế vào thu", "37445/goi-hue-vao-thu"],
];
const modern: [string, string, string?][] = [
  ["Có chàng trai viết lên cây", "9078/co-chang-trai-viet-len-cay-chi-co-hop-am/babynhoc_194"],
  ["Tháng tư là lời nói dối của em", "8091/thang-tu-la-loi-noi-doi-cua-em", "5255-thang-4-la-loi-noi-doi-cua-em"],
  ["Xuôi dòng Cửu Long", "58451/xuoi-dong-cuu-long"],
  ["Ngồi tựa mạn thuyền", "30747/ngoi-tua-man-thuyen"],
  ["Trẩy hội xuân", "24241/tray-hoi-xuan"],
  ["Bà Rằng bà Rí", "20253/ba-rang-ba-ri"],
  ["Thế giới qua ô cửa sổ", "37789/the-gioi-qua-o-cua-so"],
  ["Chai bia", "45177/chai-bia"],
  ["Bố ơi cuộc sống sắc màu", "37788/bo-oi-cuoc-song-sac-mau"],
  ["Cô Xuân", "45946/co-xuan"],
  ["Con mèo nghèo (HUMAN)", "65710/con-meo-ngheo-human"],
  ["Mồ hôi đá", "56318/mo-hoi-da"],
  ["Tháng mười có em", "53068/thang-muoi-co-em"],
  ["Cưu mang", "41480/cuu-mang"],
];

export const VIETNAMESE_SONGS: Song[] = [
  ...folk.map(([title, score, chords]): Song => ({ title, genre: "Dân ca", sources: [sheet(score), ...(chords ? [guitar(chords)] : [])] })),
  ...lyrical.map(([title, path, score]): Song => ({ title, genre: "Trữ tình", sources: [guitar(path), ...(score ? [sheet(score)] : [])] })),
  ...modern.map(([title, path, score]): Song => ({ title, genre: "Nhạc Việt", sources: [guitar(path), ...(score ? [sheet(score)] : [])] })),
];

const normalize = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").trim();

export function findVietnameseSongs(query: string, genre: SongGenre | "", kind: SongSource["kind"] | "") {
  const keyword = normalize(query);
  return VIETNAMESE_SONGS.filter((song) =>
    normalize(song.title).includes(keyword) && (!genre || song.genre === genre) &&
    (!kind || song.sources.some((source) => source.kind === kind)),
  );
}
