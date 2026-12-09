import { dispatchV1ReadyEvent } from 'test-utils';

import { setReady } from '../../listeners';
import { addLegacyAction, addLegacyFilter, applyLegacyFilters } from '../legacy-hooks';

type WindowWithHooks = { elementor?: { hooks: Record< string, jest.Mock > } };

const setHooks = () => {
	const hooks = {
		addFilter: jest.fn(),
		addAction: jest.fn(),
		applyFilters: jest.fn( ( _name: string, value: unknown ) => `filtered ${ value }` ),
	};

	( window as unknown as WindowWithHooks ).elementor = { hooks };

	return hooks;
};

describe( 'legacy hooks', () => {
	afterEach( () => {
		delete ( window as unknown as WindowWithHooks ).elementor;
		setReady( false );
	} );

	it( 'adds a filter and an action at once when the hooks exist', () => {
		// Arrange.
		const hooks = setHooks();
		const callback = jest.fn();

		// Act.
		addLegacyFilter( 'navigator/element/title', callback );
		addLegacyAction( 'navigator/layout/show', callback );

		// Assert.
		expect( hooks.addFilter ).toHaveBeenCalledWith( 'navigator/element/title', callback );
		expect( hooks.addAction ).toHaveBeenCalledWith( 'navigator/layout/show', callback );
	} );

	it( 'adds them once v1 is ready when the hooks are not available yet', () => {
		// Arrange.
		const callback = jest.fn();
		addLegacyFilter( 'navigator/element/title', callback );
		addLegacyAction( 'navigator/layout/show', callback );
		const hooks = setHooks();

		// Act.
		dispatchV1ReadyEvent();

		// Assert.
		expect( hooks.addFilter ).toHaveBeenCalledTimes( 1 );
		expect( hooks.addAction ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'applies the filters, or returns the value before the hooks exist', () => {
		// Arrange.
		const valueWithoutHooks = applyLegacyFilters( 'navigator/element/show-children', 'value' );
		setHooks();

		// Act.
		const filteredValue = applyLegacyFilters( 'navigator/element/show-children', 'value' );

		// Assert.
		expect( valueWithoutHooks ).toBe( 'value' );
		expect( filteredValue ).toBe( 'filtered value' );
	} );
} );
