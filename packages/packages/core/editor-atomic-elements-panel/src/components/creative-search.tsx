import * as React from 'react';
import { Box } from '@elementor/ui';
import { __, _n, sprintf } from '@wordpress/i18n';

const INPUT_ID = 'elementor-panel-creative-search-input';

const VISUALLY_HIDDEN_SX = {
	position: 'absolute',
	width: 1,
	height: 1,
	overflow: 'hidden',
	clip: 'rect(0 0 0 0)',
};

type CreativeSearchProps = {
	resultCount: number;
	value: string;
	isSearching: boolean;
	onChange: ( value: string ) => void;
};

export function CreativeSearch( { value, isSearching, onChange, resultCount }: CreativeSearchProps ) {
	return (
		<div id="elementor-panel-creative-search-area">
			<div id="elementor-panel-creative-search-wrapper">
				<label htmlFor={ INPUT_ID } className="screen-reader-text">
					{ __( 'Search creative ideas:', 'elementor' ) }
				</label>
				<input
					type="search"
					id={ INPUT_ID }
					value={ value }
					placeholder={ __( 'Search ideas…', 'elementor' ) }
					autoComplete="off"
					onChange={ ( event ) => onChange( event.target.value ) }
					onKeyDown={ ( event ) => event.key === 'Escape' && onChange( '' ) }
				/>
				<i className="eicon-search-bold" aria-hidden="true" />
			</div>
			<Box role="status" sx={ VISUALLY_HIDDEN_SX }>
				{ isSearching &&
					( resultCount === 0
						? __( 'No ideas found.', 'elementor' )
						: sprintf(
								/* translators: %d: number of matching ideas */
								_n( '%d idea found.', '%d ideas found.', resultCount, 'elementor' ),
								resultCount
						  ) ) }
			</Box>
		</div>
	);
}
