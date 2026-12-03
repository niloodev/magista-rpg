import type { ArenaSlice } from "@/modules/arena/store/arenaSlice/arenaSlice.types";
import type { SessionSlice } from "@/modules/auth/store/sessionSlice/sessionSlice.types";
import type { ImagesSlice } from "@/modules/images/store/imagesSlice/imagesSlice.types";
import type { JournalSlice } from "@/modules/journal/store/journalSlice/journalSlice.types";
import type { LibrarySlice } from "@/modules/library/store/librarySlice/librarySlice.types";
import type { MarkedSlice } from "@/modules/marked/store/markedSlice/markedSlice.types";
import type { SheetSlice } from "@/modules/sheet/store/sheetSlice/sheetSlice.types";
import type { ShowcaseSlice } from "@/modules/showcase/store/showcaseSlice/showcaseSlice.types";
import type { TableSlice } from "@/modules/table/store/tableSlice/tableSlice.types";

export type AppStore = SessionSlice &
  TableSlice &
  SheetSlice &
  LibrarySlice &
  MarkedSlice &
  ArenaSlice &
  ImagesSlice &
  ShowcaseSlice &
  JournalSlice;
