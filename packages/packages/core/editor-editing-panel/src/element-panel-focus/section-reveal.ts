import { useStateByElement } from '../hooks/use-state-by-element';

export const SECTION_REVEAL_KEY = 'section-reveal';

// A request older than this is ignored, so it can't fire later on an unrelated visit to the element.
export const SECTION_REVEAL_TIMEOUT_MS = 3000;

export type SectionRevealRequest = {
	sectionName: string;
	requestedAt: number;
};

// Whether the style section of the current element should open and scroll into view, and a callback to clear the request.
export function useSectionReveal( sectionName: string ) {
	const [ request, setRequest ] = useStateByElement< SectionRevealRequest | null >( SECTION_REVEAL_KEY, null );

	const isRequested =
		request?.sectionName === sectionName && Date.now() - request.requestedAt < SECTION_REVEAL_TIMEOUT_MS;

	return { isRequested, clear: () => setRequest( null ) };
}
