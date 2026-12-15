type ExtendedWindow = Window & { elementorCommonConfig?: { version?: string } };

function getCoreVersion(): string {
	return ( window as ExtendedWindow ).elementorCommonConfig?.version ?? '0.0';
}

export function isCoreAtLeast( minVersion: string ): boolean {
	const version = getCoreVersion();
	const [ major, minor ] = version.split( '.' ).map( Number );
	const [ minMajor, minMinor ] = minVersion.split( '.' ).map( Number );

	return major > minMajor || ( major === minMajor && minor >= minMinor );
}
