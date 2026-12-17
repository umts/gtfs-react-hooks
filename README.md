# gtfs-react-hooks

React hooks for fetching data from gtfs sources.

## Usage

The two main hooks provided by this library (`useGtfsSchedule` and `useGtfsRealtime`) handle parsing
and periodic refreshing of [GTFS Schedule][gtfs-schedule-standard] and [GTFS Realtime][gtfs-realtime-standard] data.

The [GTFS Realtime Language Bindings for Node][gtfs-realtime-node] are used for parsing GTFS Realtime data
and its types are relevant when using the `useGtfsRealtime` hook.

Note that due to dependency constraints, this library must be processed by a bundler such as [vite][vite].

These hooks use the application's TanStack Query client. Wrap the component tree in `QueryClientProvider`:

```javascript
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient();

root.render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>,
);
```

### API

`useGtfsSchedule(url, timeout, retry = 1000)` downloads and parses a GTFS Schedule ZIP. Its files become available
progressively as they are parsed.

`useGtfsScheduleCsv(url, timeout, retry = 1000)` downloads and parses a single GTFS Schedule CSV file.

`useGtfsRealtime(url, timeout, retry = 1000)` downloads and decodes a GTFS Realtime protobuf feed.

All three hooks return the standard TanStack Query result object. Read parsed data from `.data`; loading, error, and
refetch status are available through the usual query-result properties. Failed requests retry after `retry`
milliseconds, and successful data refreshes after `timeout` milliseconds. Fetch requests must return HTTP status 200.

### Examples

```javascript
import { useGtfsRealtime, useGtfsSchedule } from "gtfs-react-hooks";

export default function MyComponent() {
  const { data: gtfsSchedule } = useGtfsSchedule(
    "https://your-domain.com/gtfs_schedule.zip",
    1000 * 60 * 60 * 24,
  );

  const { data: gtfsRealtimeAlerts } = useGtfsRealtime(
    "https://your-domain.com/gtfs-realtime-alerts",
    1000 * 30,
  );

  // ...
}
```

## Contributing

Bug reports and pull requests are welcome on [GitHub][github].

Due to automatic version detection in our release process, **all commits to the master branch must follow
[conventional commits][conventional-commits] formatting.** Pay close attention to this when squashing your PRs and
setting your commit messages on the main branch.

## Development

The library is built using [vite][vite]/[node.js][nodejs]. It is recommended that you use
[nodenv][nodenv] to manage local node installations.

### Requirements

- node.js matching the version in the `.node-version` file (just run `nodenv install` if using nodenv)

### Setup

```sh
npm install # bundle dependencies
```

### Scripts

```sh
npm run build    # builds the library.
npm run fmt      # runs the js formatter.
npm run lint     # runs the js linter.
npm run test     # runs the test suite.
```

## Release

Releases are (mostly) automated using [semantic-release][semantic-release]. It can be run using the `deploy.yml` github
action, which has a manual `workflow_dispatch` trigger.

Again, **all commits to the master branch must follow [conventional commits][conventional-commits] format.** Verify
that all commits since the last release adhere to the standard before triggering a release.

## License

The application is available as open source under the terms of the [MIT License](license).

[conventional-commits]: https://www.conventionalcommits.org/en/v1.0.0/#summary
[github]: https://github.com/umts/gtfs-react-hooks
[gtfs-realtime-node]: https://gtfs.org/documentation/realtime/language-bindings/nodejs/
[gtfs-realtime-standard]: https://gtfs.org/documentation/realtime/reference/
[gtfs-schedule-standard]: https://gtfs.org/documentation/schedule/reference/
[license]: https://opensource.org/licenses/MIT
[nodejs]: https://nodejs.org
[nodenv]: https://github.com/nodenv/nodenv
[npm]: https://www.npmjs.com
[semantic-release]: https://github.com/semantic-release/semantic-release
[vite]: https://vitejs.dev
