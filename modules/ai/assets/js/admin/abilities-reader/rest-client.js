import apiFetch from '@wordpress/api-fetch';

function mapApiFetchError( error ) {
	if ( ! error || typeof error !== 'object' ) {
		return error;
	}

	const status = error.data?.status ?? ( 'rest_no_route' === error.code ? 404 : 500 );
	const payload = JSON.stringify( {
		code: error.code ?? 'unknown_error',
		message: error.message ?? String( error ),
	} );

	return new Error( `HTTP error ${ status }: ${ payload }` );
}

export async function callWpApi( endpoint, method, data ) {
	try {
		const options = {
			path: endpoint,
			method,
			parse: false,
		};

		if ( data && ( 'POST' === method || 'PUT' === method || 'PATCH' === method ) ) {
			options.data = data;
		}

		const response = await apiFetch( options );

		const totalItemsHeader = response.headers.get( 'X-WP-Total' );
		const totalPagesHeader = response.headers.get( 'X-WP-TotalPages' );
		const totalItems = totalItemsHeader ? parseInt( totalItemsHeader, 10 ) : undefined;
		const totalPages = totalPagesHeader ? parseInt( totalPagesHeader, 10 ) : undefined;

		const json = await response.json();

		return {
			data: json,
			totalItems,
			totalPages,
		};
	} catch ( error ) {
		throw mapApiFetchError( error );
	}
}
