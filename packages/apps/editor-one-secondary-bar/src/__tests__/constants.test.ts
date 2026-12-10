import {
	SECONDARY_BAR_FINDER_SLOT_COMPACT_WIDTH_PX,
	SECONDARY_BAR_FINDER_SLOT_WITH_LEADING_INSET_WIDTH_PX,
} from '../constants';

describe( 'secondary bar layout constants', () => {
	it( 'should match the PHP placeholder finder slot widths in SCSS', () => {
		// Assert
		expect( SECONDARY_BAR_FINDER_SLOT_WITH_LEADING_INSET_WIDTH_PX ).toBe( 63 );
		expect( SECONDARY_BAR_FINDER_SLOT_COMPACT_WIDTH_PX ).toBe( 47 );
	} );
} );
