
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]

DATASETS = {
    "Real Mathematics": ROOT / "data/raw/real/student-mat.csv",
    "Real Portuguese": ROOT / "data/raw/real/student-por.csv",
    "Synthetic": ROOT / "data/synthetic/synthetic_students.csv",
}

for name, path in DATASETS.items():
    df = pd.read_csv(path, sep=";")

    print("\n" + "=" * 50)
    print(name)
    print("=" * 50)

    print(f"Number of students: {len(df)}")
    print(f"Number of columns: {len(df.columns)}")
    print(f"Missing values: {df.isna().sum().sum()}")
    print(f"Duplicate rows: {df.duplicated().sum()}")

    print("\nFinal grade statistics:")
    print(df["G3"].describe())

    print("\nPass/Fail distribution:")
    print(
        df["G3"]
        .ge(10)
        .map({True: "Pass", False: "Fail"})
        .value_counts()
    )

    print("\nColumns:")
    print(df.columns.tolist())
