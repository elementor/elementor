import * as fs from 'fs';
import * as path from 'path';

import {
	SECONDARY_BAR_ACTION_PADDING_INLINE_PX,
	SECONDARY_BAR_FINDER_SLOT_COMPACT_WIDTH_PX,
	SECONDARY_BAR_FINDER_SLOT_WITH_LEADING_INSET_WIDTH_PX,
	SECONDARY_BAR_ICON_ACTIONS_GAP_PX,
} from '../constants';

const PLACEHOLDER_SCSS_PATH = path.resolve(
	__dirname,
	'../../../../../modules/editor-one/assets/scss/_secondary-bar-placeholder.scss'
);

const readPlaceholderFinderWidthsPx = (): { compact: number; full: number } => {
	const scss = fs.readFileSync( PLACEHOLDER_SCSS_PATH, 'utf8' );
	const withLeadingInsetMatch = scss.match(
		/\.e-one-secondary-bar-placeholder__finder\s*\{\s*width:\s*(\d+)px/
	);
	const compactMatch = scss.match( /&--after-addons\s*\{\s*width:\s*(\d+)px/ );

	if ( ! withLeadingInsetMatch?.[ 1 ] || ! compactMatch?.[ 1 ] ) {
		throw new Error( 'Could not parse finder placeholder widths from SCSS' );
	}

	return {
		full: Number( withLeadingInsetMatch[ 1 ] ),
		compact: Number( compactMatch[ 1 ] ),
	};
};

describe( 'secondary bar layout constants', () => {
	it( 'should match the PHP placeholder finder slot widths in SCSS', () => {
		// Arrange
		const placeholderWidths = readPlaceholderFinderWidthsPx();

		// Assert
		expect( SECONDARY_BAR_FINDER_SLOT_WITH_LEADING_INSET_WIDTH_PX ).toBe( placeholderWidths.full );
		expect( SECONDARY_BAR_FINDER_SLOT_COMPACT_WIDTH_PX ).toBe( placeholderWidths.compact );
	} );

	it( 'should keep icon action gap aligned with the bar edge inset', () => {
		// Assert
		expect( SECONDARY_BAR_ICON_ACTIONS_GAP_PX ).toBe( SECONDARY_BAR_ACTION_PADDING_INLINE_PX );
	} );
} );
