import {
	SECONDARY_BAR_ACTION_PADDING_INLINE_PX,
	SECONDARY_BAR_FINDER_SLOT_COMPACT_WIDTH_PX,
	SECONDARY_BAR_FINDER_SLOT_WITH_LEADING_INSET_WIDTH_PX,
	SECONDARY_BAR_ICON_ACTIONS_GAP_PX,
} from '../constants';

describe( 'secondary bar layout constants', () => {
	it( 'should match the PHP placeholder finder slot widths in SCSS', () => {
		// Assert
		expect( SECONDARY_BAR_FINDER_SLOT_WITH_LEADING_INSET_WIDTH_PX ).toBe( 63 );
		expect( SECONDARY_BAR_FINDER_SLOT_COMPACT_WIDTH_PX ).toBe( 47 );
	} );

	it( 'should keep icon action gap aligned with the bar edge inset', () => {
		// Assert
		expect( SECONDARY_BAR_ICON_ACTIONS_GAP_PX ).toBe( SECONDARY_BAR_ACTION_PADDING_INLINE_PX );
	} );
} );
