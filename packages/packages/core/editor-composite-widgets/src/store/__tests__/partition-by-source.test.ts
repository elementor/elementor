import { buildCompositeWidgetId } from 'test-utils';

import { type CompositeWidgetDefinition } from '../../types';
import { partitionBySource } from '../partition-by-source';

const CODE_WIDGET_ID = buildCompositeWidgetId( 'icon-button' );
const SITE_WIDGET_ID = buildCompositeWidgetId( 'promo-card', 'site' );

const createDefinition = ( id: string, source: CompositeWidgetDefinition[ 'source' ] ): CompositeWidgetDefinition => ( {
	id,
	version: 1,
	source,
	stage: 'published',
	title: id,
	template: { elType: 'e-flexbox' } as CompositeWidgetDefinition[ 'template' ],
} );

describe( 'partitionBySource', () => {
	it( 'should split definitions into code and site maps', () => {
		// Arrange.
		const codeDefinition = createDefinition( CODE_WIDGET_ID, 'code' );
		const siteDefinition = createDefinition( SITE_WIDGET_ID, 'site' );

		// Act.
		const partitions = partitionBySource( {
			[ CODE_WIDGET_ID ]: codeDefinition,
			[ SITE_WIDGET_ID ]: siteDefinition,
		} );

		// Assert.
		expect( partitions ).toEqual( {
			code: { [ CODE_WIDGET_ID ]: codeDefinition },
			site: { [ SITE_WIDGET_ID ]: siteDefinition },
		} );
	} );

	it( 'should return empty maps for no definitions', () => {
		// Act.
		const partitions = partitionBySource( {} );

		// Assert.
		expect( partitions ).toEqual( { code: {}, site: {} } );
	} );
} );
