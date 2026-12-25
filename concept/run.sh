[ -n "$SKIP" ] || npx vite build -c concept/vite.config.mjs || exit 1
for i in ${1//,/ }; do node concept/shot.cjs /tmp/o "$i" "${2:-scene}" "${3:-1280}" "${4:-720}" "${5:-1}" 2>&1 | cut -c1-900 & [ $((++n % 2)) = 0 ] && wait; done; wait
