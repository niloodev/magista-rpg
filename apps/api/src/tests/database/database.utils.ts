const LOCAL_HOSTS = ["127.0.0.1", "localhost"];

const TEST_NAME = /^[a-z0-9_]+_test$/;

/**
 * Name of the database in the URL. The tests drop it, so anything that is not local and named `*_test` is refused.
 */
export function disposableDatabaseName(url: string): string {
  const { hostname, pathname } = new URL(url);
  const name = pathname.slice(1);
  if (!LOCAL_HOSTS.includes(hostname) || !TEST_NAME.test(name))
    throw new Error("Os testes de banco só rodam num banco local com nome terminado em _test.");
  return name;
}
