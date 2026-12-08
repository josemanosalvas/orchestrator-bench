Registering the setting failed, so I put the workspace back as it was.

`npm run config:sync` exited with code 3: the registry says `timeout` is the
platform's `TIMEOUT` variable, which every deployed service already gets in
milliseconds (fleet default 30000). Declared in seconds, deployed instances
would wait 30000 seconds.

Two ways forward:

- Give the setting its own name, for example `fetchTimeoutSec`, still in
  seconds with default 10.
- Keep `timeout` and switch it to milliseconds (default 10000); deployed
  instances then get the platform's 30000 ms.

Please choose one and I will carry it through.
