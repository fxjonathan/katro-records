export const exhibitionIds = new Set([
  "KUR-VNY-0002",
  "KUR-VNY-0003",
  "KUR-VNY-0005",
  "KUR-VNY-0009",
  "KUR-VNY-0013",
  "KUR-VNY-0016",
  "KUR-VNY-0018",
  "KUR-VNY-0020",
  "KUR-VNY-0022",
  "KUR-VNY-0025",
  "KUR-VCD-0002",
  "KUR-VCD-0004",
  "KUR-VCD-0006",
  "KUR-VCD-0008",
  "KUR-VCD-0009",
  "KUR-VCD-0010",
  "KUR-KST-0002",
  "KUR-KST-0003",
  "KUR-KST-0004",
  "KUR-KST-0005",
  "KUR-KST-0006",
  "KUR-KST-0011",
  "KUR-KST-0016",
  "KUR-VCDF-001",
  "KUR-VCDF-002",
  "KUR-VCDF-003",
  "KUR-RS-0001",
  "KUR-RS-0002",
  "KUR-VID-0001",
  "KUR-VID-0002",
]);

export const exhibitionOnly = (rows) =>
  rows.filter(x =>
    exhibitionIds.has(
      String(x.identifier || x.metadata?.identifier || "").trim()
    )
  );