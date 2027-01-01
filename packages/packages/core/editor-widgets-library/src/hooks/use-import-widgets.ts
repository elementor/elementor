import { useState } from 'react';

import { type ImportStatus, type LibraryWidget } from '../types';
import { importWidget } from '../utils/import-widget';
import { notifyImported, notifyImportFailed } from '../utils/notify-import';

export function useImportWidgets() {
	const [ statuses, setStatuses ] = useState< Record< string, ImportStatus > >( {} );

	const setStatus = ( id: string, status: ImportStatus ) =>
		setStatuses( ( current ) => ( { ...current, [ id ]: status } ) );

	const startImport = async ( widget: LibraryWidget ) => {
		setStatus( widget.id, 'importing' );

		try {
			await importWidget( widget.id );
		} catch {
			setStatus( widget.id, 'idle' );
			notifyImportFailed( widget );
			return;
		}

		setStatus( widget.id, 'imported' );
		notifyImported( widget );
	};

	const getImportStatus = ( id: string ): ImportStatus => statuses[ id ] ?? 'idle';

	return { getImportStatus, startImport };
}
