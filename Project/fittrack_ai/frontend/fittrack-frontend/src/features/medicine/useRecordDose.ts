import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { recordMedicineDose, type Medicine, type MedicineDose } from "@/api/medicine.api";
import { getApiErrorMessage } from "@/lib/format";
import { lowStock, stockText } from "./medicine-labels";

type DoseRecord = Pick<MedicineDose, "medicineId" | "date" | "time" | "status">;

/** Records one or more doses, one after another because they may share a medicine. */
export function useRecordDose() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (records: DoseRecord[]) => {
      const saved: Medicine[] = [];
      for (const record of records) saved.push(await recordMedicineDose(record));
      return saved;
    },
    onSuccess: (saved, records) => {
      if (records[0]?.status !== "TAKEN") return;
      for (const item of new Map(saved.map((medicine) => [medicine.id, medicine])).values()) {
        if (lowStock(item)) toast.warning(`${item.name}: ${stockText(item).toLowerCase()}. Nhớ mua thêm.`);
      }
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Không thể ghi cữ thuốc")),
    onSettled: () => client.invalidateQueries({ queryKey: ["medicines"] }),
  });
}
