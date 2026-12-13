import * as React from 'react';
import { SearchIcon, XIcon } from '@elementor/icons';
import { Box, IconButton, InputAdornment, TextField } from '@elementor/ui';
import { __, _n, sprintf } from '@wordpress/i18n';

type Props = {
	value: string;
	isSearching: boolean;
	onChange: ( value: string ) => void;
	resultsCount?: number;
	id?: string;
};

const DEFAULT_INPUT_ID = 'elementor-panel-elements-search-input';

const VISUALLY_HIDDEN_SX = {
	position: 'absolute',
	width: 1,
	height: 1,
	overflow: 'hidden',
	clip: 'rect(0 0 0 0)',
};

export function ElementsSearch( { value, isSearching, onChange, resultsCount, id = DEFAULT_INPUT_ID }: Props ) {
	return (
		<div id="elementor-panel-elements-search-area" className="e-atomic-elements-search">
			<label htmlFor={ id } className="screen-reader-text">
				{ __( 'Search Widget:', 'elementor' ) }
			</label>
			<TextField
				fullWidth
				size="tiny"
				type="search"
				// The field has its own clear button, so hide the browser's built-in one.
				sx={ { '& input::-webkit-search-cancel-button': { display: 'none' } } }
				id={ id }
				value={ value }
				placeholder={ __( 'Search…', 'elementor' ) }
				autoComplete="off"
				onChange={ ( event: React.ChangeEvent< HTMLInputElement > ) => onChange( event.target.value ) }
				onKeyDown={ ( event: React.KeyboardEvent ) => event.key === 'Escape' && onChange( '' ) }
				InputProps={ {
					startAdornment: (
						<InputAdornment position="start">
							<SearchIcon fontSize="tiny" />
						</InputAdornment>
					),
					endAdornment: value && (
						<IconButton
							size="tiny"
							onClick={ () => onChange( '' ) }
							aria-label={ __( 'Clear', 'elementor' ) }
						>
							<XIcon color="action" fontSize="tiny" />
						</IconButton>
					),
				} }
			/>
			<Box role="status" sx={ VISUALLY_HIDDEN_SX }>
				{ isSearching &&
					resultsCount !== undefined &&
					( resultsCount === 0
						? __( 'No elements found.', 'elementor' )
						: sprintf(
								/* translators: %d: number of matching elements */
								_n( '%d element found.', '%d elements found.', resultsCount, 'elementor' ),
								resultsCount
						  ) ) }
			</Box>
		</div>
	);
}
