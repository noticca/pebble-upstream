#!/bin/sh
# Mandatory before every release: looks for private data in the project, its Git history and the .pbw.
# usage: tools/check-private.sh [file with one private term per line, kept outside this repository]
# Without the file, as on GitHub, only general patterns such as email addresses and tokens are checked.
[ $# = 0 ] || [ -s "$1" ] || { echo "Missing or empty list of private terms"; exit 2; }
terms=$(mktemp); work=$(mktemp -d); found=0
trap 'rm -rf "$terms" "$work"' EXIT
[ $# = 0 ] || grep -v '^ *$' "$1" > "$terms"
generic='/home/[a-z]|/Users/|C:\\Users|claude\.ai/|BEGIN [A-Z ]*PRIVATE KEY|gh[pousr]_[A-Za-z0-9]{20}|github_pat_|eyJ[A-Za-z0-9_-]{20}|homeassistant\.local|192\.168\.|[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[a-z]{2,}'

scan() {	# name, directory
	hits=$(cd "$2" && { grep -rlaiF -f "$terms" --exclude=".lock-waf*" --exclude-dir=.git --exclude-dir=build --exclude-dir=node_modules . ;
		grep -rlaE "$generic" --exclude=".lock-waf*" --exclude-dir=.git --exclude-dir=build --exclude-dir=node_modules --exclude=check-private.sh . ; } | sort -u)
	[ -z "$hits" ] || { echo "$1:"; echo "$hits"; found=1; }
}

scan "Project" .
for pbw in build/*.pbw; do
	[ -e "$pbw" ] || continue
	mkdir -p "$work/pbw" && unzip -q -o "$pbw" -d "$work/pbw"
	scan "$pbw" "$work/pbw"
done
if [ -d .git ]; then
	git log --all --format='%an <%ae> %cn <%ce>%n%B' -p > "$work/history.txt"
	if grep -aiF -f "$terms" "$work/history.txt" >/dev/null ||
		grep -aE "$generic" "$work/history.txt" | grep -vE 'users\.noreply\.github\.com|<noreply@(anthropic|github)\.com>' | grep -v 'generic=' >/dev/null; then
		echo "Git history: private data found"; found=1
	fi
fi
for image in $(find . -name '*.png' -not -path './build/*' -not -path './node_modules/*'); do
	if grep -aqE 'tEXt|iTXt|zTXt|eXIf' "$image"; then echo "$image: contains metadata"; found=1; fi
done
[ $found = 0 ] && echo "No private data found$([ $# = 0 ] && echo " (general patterns only)"). Screenshots still need a look by eye." || exit 1
