import { useCallback } from 'react';

import { switchToDocument } from '../sync/utils';
import { getUpdateUrl } from './utils';

type NavigateToDocumentOptions = {
	/**
	 * Defaults to true: the editor opens the document's default panel route (the widgets panel).
	 * Pass false to stay in the current panel, e.g. when moving between existing documents from the Site content panel.
	 */
	shouldNavigateToDefaultRoute?: boolean;
};

export default function useNavigateToDocument() {
	return useCallback( async ( id: number, options: NavigateToDocumentOptions = {} ) => {
		const url = getUpdateUrl( id );
		await switchToDocument( id, {
			setAsInitial: true,
			...options,
			...( false === options.shouldNavigateToDefaultRoute && { shouldKeepPanel: true } ),
		} );
		history.replaceState( {}, '', url );
	}, [] );
}
