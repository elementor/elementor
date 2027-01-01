export function formatDate( date: string ): string | null {
	const parsedDate = new Date( date );

	if ( Number.isNaN( parsedDate.getTime() ) ) {
		return null;
	}

	return parsedDate.toLocaleDateString( document.documentElement.lang || undefined, {
		dateStyle: 'long',
		timeZone: 'UTC',
	} );
}
