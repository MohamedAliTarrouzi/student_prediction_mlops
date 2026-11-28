
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]

DATA_PATH = ROOT / "data/raw/StudentPerformanceFactors.csv"

df = pd.read_csv(DATA_PATH)

print("\n=== DATASET SHAPE ===")
print(df.shape)

print("\n=== FIRST FIVE ROWS ===")
print(df.head())

print("\n=== DATA TYPES ===")
print(df.dtypes)

print("\n=== MISSING VALUES ===")
print(df.isna().sum())

print("\n=== DUPLICATE ROWS ===")
print(df.duplicated().sum())

print("\n=== NUMERICAL STATISTICS ===")
print(df.describe().T)

print("\n=== CATEGORICAL VALUES ===")
for col in df.select_dtypes(exclude="number").columns:
    print(f"\n{col}:")
    print(df[col].value_counts(dropna=False))

print("\n=== TARGET STATISTICS ===")
print(df["Exam_Score"].describe())

print("\n=== TARGET DISTRIBUTION ===")
print(df["Exam_Score"].value_counts().sort_index())

print("\n=== NUMERICAL CORRELATIONS ===")
print(
    df.corr(numeric_only=True)["Exam_Score"]
    .sort_values(ascending=False)
)
