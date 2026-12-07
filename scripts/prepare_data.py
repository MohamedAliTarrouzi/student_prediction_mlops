from pathlib import Path
import yaml
from sklearn.model_selection import train_test_split
from src.preprocessing import load_data, clean_data


def main():

    # Load configuration
    with open("params.yaml", "r") as file:
        params = yaml.safe_load(file)["data"]

    # Load raw dataset
    df = load_data(params["raw_path"])

    print(f"Raw dataset shape: {df.shape}")
    print(f"Initial missing values: {df.isna().sum().sum()}")

    # Clean dataset
    df = clean_data(
        df,
        missing_category=params["missing_category"],
    )

    print(f"Cleaned dataset shape: {df.shape}")
    print(f"Remaining missing values: {df.isna().sum().sum()}")

    test_size = params["test_size"]
    validation_size = params["validation_size"]
    random_state = params["random_state"]

    if not (
        0 < test_size < 1
        and 0 < validation_size < 1
        and test_size + validation_size < 1
    ):
        raise ValueError("Invalid dataset split sizes.")

    # Separate test set
    train_val, test = train_test_split(
        df,
        test_size=test_size,
        random_state=random_state,
    )

    # Separate training and validation sets
    relative_validation_size = (
        validation_size / (1 - test_size)
    )

    train, validation = train_test_split(
        train_val,
        test_size=relative_validation_size,
        random_state=random_state,
    )

    # Create output directory
    output_dir = Path(params["output_dir"])
    output_dir.mkdir(parents=True, exist_ok=True)

    # Save datasets
    train.to_csv(
        output_dir / "train.csv",
        index=False,
        lineterminator="\n",
    )

    validation.to_csv(
        output_dir / "validation.csv",
        index=False,
        lineterminator="\n",
    )

    test.to_csv(
        output_dir / "test.csv",
        index=False,
        lineterminator="\n",
    )

    print("\n=== DATA PREPARATION COMPLETED ===")
    print(f"Training rows: {len(train)}")
    print(f"Validation rows: {len(validation)}")
    print(f"Testing rows: {len(test)}")
    print(f"Total rows: {len(df)}")
    print(f"Features: {len(df.columns) - 1}")
    print(f"Output directory: {output_dir}")


if __name__ == "__main__":
    main()
