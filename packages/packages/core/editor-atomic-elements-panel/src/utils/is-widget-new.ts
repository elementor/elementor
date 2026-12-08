import { type ExtendedWindow } from '../types';

// A widget shows the "New" badge while the current Core major.minor version is less than or equal to the
// `new_until_version` it declares. Patch versions are ignored.
// Mirrors the Legacy panel rule in `assets/dev/js/editor/regions/panel/pages/elements/utils/is-widget-new.js`.
export function isWidgetNew( newUntilVersion: string | undefined, currentVersion: string | undefined ): boolean {
	if ( ! newUntilVersion || ! currentVersion ) {
		return false;
	}

	const [ curMajor, curMinor = 0 ] = parseVersion( currentVersion );
	const [ untilMajor, untilMinor = 0 ] = parseVersion( newUntilVersion );

	if ( [ curMajor, curMinor, untilMajor, untilMinor ].some( Number.isNaN ) ) {
		return false;
	}

	return curMajor < untilMajor || ( curMajor === untilMajor && curMinor <= untilMinor );
}

export function getCoreVersion(): string | undefined {
	return ( window as unknown as ExtendedWindow ).elementor?.config?.version;
}

function parseVersion( version: string ) {
	return version.split( '.' ).map( Number );
}
