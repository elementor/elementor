import * as React from 'react';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@elementor/editor-ui';
import { FilterIcon } from '@elementor/icons';
import { Link, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { getEmptyFilterMessage } from './structure-filter-messages';
import { type StructureIndicationsFilterApi } from './types';

type EmptyViewProps = {
	message: string;
	onClear: () => void;
};

function StructureFilterEmpty( { message, onClear }: EmptyViewProps ) {
	return (
		<div className="elementor-navigator__structure-filter-empty">
			<FilterIcon
				aria-hidden
				fontSize="small"
				sx={ { color: 'text.secondary', display: 'block', margin: '0 auto 8px' } }
			/>
			<Typography className="elementor-navigator__structure-filter-empty__title" variant="subtitle2">
				{ __( 'No matching elements', 'elementor' ) }
			</Typography>
			<Typography
				className="elementor-navigator__structure-filter-empty__message"
				color="text.secondary"
				variant="caption"
			>
				{ message }
			</Typography>
			<Link
				className="elementor-navigator__structure-filter-clear"
				color="secondary"
				component="button"
				onClick={ onClear }
				type="button"
				variant="caption"
			>
				{ __( 'Clear filters', 'elementor' ) }
			</Link>
		</div>
	);
}

type EmptyHostProps = {
	api: StructureIndicationsFilterApi;
	host: HTMLElement;
	list: HTMLElement | null;
};

function StructureFilterEmptyHost( { api, host, list }: EmptyHostProps ) {
	const [ message, setMessage ] = useState( '' );

	useEffect( () => {
		const onSynced = ( event: Event ) => {
			const { detail } = event as CustomEvent< { isFiltering: boolean; matchCount: number } >;
			const filters = api.getStructureFilters();
			const emptyMessage = detail.isFiltering && 0 === detail.matchCount ? getEmptyFilterMessage( filters ) : '';

			setMessage( emptyMessage );
			host.toggleAttribute( 'hidden', ! emptyMessage );
			list?.classList.toggle( 'elementor-navigator__elements--structure-filter-empty', Boolean( emptyMessage ) );
		};

		window.addEventListener( 'elementor/navigator/structure-indications/synced', onSynced );

		return () => {
			window.removeEventListener( 'elementor/navigator/structure-indications/synced', onSynced );
		};
	}, [ api, host, list ] );

	if ( ! message ) {
		return null;
	}

	return (
		<ThemeProvider>
			<StructureFilterEmpty
				message={ message }
				onClear={ () => {
					api.setStructureFilters( { interactions: false, css: false } );
					api.scheduleStructureIndicationsSync();
				} }
			/>
		</ThemeProvider>
	);
}

export function mountStructureFilterEmptyHost(
	host: HTMLElement,
	list: HTMLElement | null,
	api: StructureIndicationsFilterApi
) {
	const root = createRoot( host );

	root.render( <StructureFilterEmptyHost api={ api } host={ host } list={ list } /> );

	return () => {
		root.unmount();
	};
}
