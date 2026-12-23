/** Database the model tests recreate on every run, on the development Postgres. */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://magista:magista@127.0.0.1:5434/magista_test";
