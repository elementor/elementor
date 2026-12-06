import { humanizePartName } from '../humanize-part-name';

describe( 'humanizePartName', () => {
	it.each( [
		[ 'icon', 'Icon' ],
		[ 'cta_label', 'Cta label' ],
		[ 'feature_1_icon', 'Feature 1 icon' ],
		[ 'plan__title', 'Plan title' ],
	] )( 'should turn %s into %s', ( part, expected ) => {
		// Act
		const name = humanizePartName( part );

		// Assert
		expect( name ).toBe( expected );
	} );
} );
