import { httpService } from '@elementor/http-client';
import { useQuery } from '@elementor/query';
import { __ } from '@wordpress/i18n';

type Dimensions = { width: number; height: number };

type MediaDetails = Dimensions & {
	sizes?: Record< string, Dimensions >;
};

const FULL_SIZE = 'full';

export const IMAGE_MEDIA_DETAILS_QUERY_KEY = 'wp-attachment-media-details';

// The REST media details hold the real generated sizes. The wp.media attachment sizes are capped to the
// theme's content width inside the editor, so they don't match what the page renders.
const fetchMediaDetails = async ( id: number ): Promise< MediaDetails | null > => {
	const response = await httpService().get< { media_details?: MediaDetails } >( `wp/v2/media/${ id }`, {
		params: { _fields: 'media_details' },
	} );

	return response.data?.media_details ?? null;
};

export const formatImageDimensions = ( { width, height }: Dimensions ) => `${ width } × ${ height }`;

// A size WordPress didn't generate (the original is smaller than it) renders the original, like `full`.
// Size names carry their bounds, e.g. "Large - 1024*1024" or "Medium Large - 768*0" (0 means no limit).
// Used when the real image is unknown (a dynamic tag, a URL image or a failed fetch), so the tooltip keeps one format.
export const formatSizeLabelDimensions = ( label: string ) => {
	const match = label.match( /(\d+)\s*[*x×]\s*(\d+)\s*$/ );

	if ( ! match ) {
		return label;
	}

	const [ , width, height ] = match;
	const auto = __( 'auto', 'elementor' );

	return `${ width === '0' ? auto : width } × ${ height === '0' ? auto : height }`;
};

export const resolveImageSizeDimensions = ( details: MediaDetails | null | undefined, size: string | null ) => {
	if ( ! details?.width || ! details?.height ) {
		return null;
	}

	const generated = size && size !== FULL_SIZE ? details.sizes?.[ size ] : undefined;

	return generated ?? { width: details.width, height: details.height };
};

export const useImageSizeDimensions = ( attachmentId: number | null, size: string | null ) => {
	const { data } = useQuery( {
		queryKey: [ IMAGE_MEDIA_DETAILS_QUERY_KEY, attachmentId ],
		queryFn: () => fetchMediaDetails( attachmentId as number ),
		enabled: !! attachmentId,
		staleTime: Infinity,
	} );

	return resolveImageSizeDimensions( data, size );
};
