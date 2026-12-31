import * as React from 'react';
import { useState } from 'react';
import { SearchField } from '@elementor/editor-ui';
import { SearchIcon } from '@elementor/icons';
import { Box, Button } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

const SEARCH_INPUT_ID = 'widgets-library-search-input';
const SEARCH_WIDTH = 320;

type LibrarySearchProps = {
	query: string;
	onSearch: ( query: string ) => void;
};

export function LibrarySearch( { query, onSearch }: LibrarySearchProps ) {
	const [ isOpen, setIsOpen ] = useState( query !== '' );

	const closeWhenLeftEmpty = ( { currentTarget, relatedTarget }: React.FocusEvent ) => {
		if ( ! query && ! currentTarget.contains( relatedTarget ) ) {
			setIsOpen( false );
		}
	};

	if ( ! isOpen ) {
		return (
			<Button
				size="small"
				color="secondary"
				startIcon={ <SearchIcon fontSize="tiny" /> }
				onClick={ () => setIsOpen( true ) }
			>
				{ __( 'Search', 'elementor' ) }
			</Button>
		);
	}

	return (
		<Box onBlur={ closeWhenLeftEmpty }>
			<label htmlFor={ SEARCH_INPUT_ID } className="screen-reader-text">
				{ __( 'Search widgets', 'elementor' ) }
			</label>
			<SearchField
				id={ SEARCH_INPUT_ID }
				value={ query }
				onSearch={ onSearch }
				placeholder={ __( 'Search widgets', 'elementor' ) }
				sx={ { p: 0, width: SEARCH_WIDTH } }
			/>
		</Box>
	);
}
