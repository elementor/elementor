describe( `$e.run( 'editor/documents/switch' )`, () => {
	let Switch, loader, showToast, run, addExitItem, load, invalidateCache;

	beforeEach( async () => {
		loader = { show: jest.fn(), hide: jest.fn() };
		showToast = jest.fn();
		addExitItem = jest.fn();
		run = jest.fn().mockResolvedValue( undefined );
		load = jest.fn().mockResolvedValue( { id: 2 } );
		invalidateCache = jest.fn();

		global.jQuery = jest.fn( () => loader );
		global.$e = {
			run,
			modules: {
				CommandBase: class {
					requireArgument() {}
				},
			},
		};
		global.elementor = {
			documents: {
				getCurrentId: () => 1,
				invalidateCache,
				getRequestArgs: ( id ) => ( { action: 'get_document_config', unique_id: `document-${ id }`, error: () => {} } ),
			},
			notifications: { showToast },
			createAjaxErrorMessage: () => 'Connection Lost.',
			getPanelView: () => ( { getPages: () => ( { view: { addExitItem } } ) } ),
		};
		global.elementorCommon = { ajax: { load } };

		Switch = ( await import( 'elementor-editor/components/documents/commands/switch' ) ).Switch;
	} );

	afterEach( () => {
		delete global.jQuery;
		delete global.elementor;
		delete global.elementorCommon;
	} );

	const runSwitch = ( args ) => new Switch().apply( { id: 2, setAsInitial: true, ...args } );

	it( 'closes the current document and opens the target', async () => {
		// Act.
		await runSwitch();

		// Assert.
		expect( run ).toHaveBeenNthCalledWith( 1, 'editor/documents/close', expect.objectContaining( { id: 1 } ) );
		expect( run ).toHaveBeenNthCalledWith( 2, 'editor/documents/open', expect.objectContaining( { id: 2 } ) );
		expect( loader.show ).toHaveBeenCalled();
		expect( loader.hide ).not.toHaveBeenCalled();
		expect( addExitItem ).toHaveBeenCalled();
	} );

	it( 'hides the loader when closing is canceled ("Don\'t leave")', async () => {
		// Arrange.
		run.mockRejectedValueOnce( 'Close document has been canceled.' );

		// Act & Assert.
		await expect( runSwitch() ).rejects.toBe( 'Close document has been canceled.' );
		expect( loader.hide ).toHaveBeenCalled();
		expect( run ).not.toHaveBeenCalledWith( 'editor/documents/open', expect.anything() );
	} );

	it( 'keeps the current document open and tells the user when the target cannot open', async () => {
		// Arrange.
		load.mockRejectedValueOnce( 'Access denied.' );

		// Act & Assert.
		await expect( runSwitch() ).rejects.toBe( 'Access denied.' );
		expect( run ).not.toHaveBeenCalled();
		expect( loader.show ).not.toHaveBeenCalled();
		expect( showToast ).toHaveBeenCalledWith( expect.objectContaining( { message: expect.stringContaining( 'Trash' ) } ) );
	} );

	it( 'shows the connection error, not the Trash message, when the request itself fails', async () => {
		// Arrange.
		load.mockRejectedValueOnce( { readyState: 0 } );

		// Act & Assert.
		await expect( runSwitch() ).rejects.toEqual( { readyState: 0 } );
		expect( run ).not.toHaveBeenCalled();
		expect( showToast ).toHaveBeenCalledWith( { message: 'Connection Lost.' } );
	} );

	it( 'checks the target with the same document request as open, without its default alert', async () => {
		// Act.
		await runSwitch();

		// Assert.
		const [ request, immediately ] = load.mock.calls[ 0 ];

		expect( request.unique_id ).toBe( 'document-2' );
		expect( request.error() ).toBeUndefined();
		expect( immediately ).toBe( true );
	} );

	it( 'asks the server, not a cached config, before closing the current document when opening as the initial document', async () => {
		// Act.
		await runSwitch();

		// Assert.
		expect( invalidateCache ).toHaveBeenCalledWith( 2 );
		expect( invalidateCache.mock.invocationCallOrder[ 0 ] ).toBeLessThan( load.mock.invocationCallOrder[ 0 ] );
		expect( load.mock.invocationCallOrder[ 0 ] ).toBeLessThan( run.mock.invocationCallOrder[ 0 ] );
	} );

	it( 'uses the cached config, like open does, when the switch is not the initial document', async () => {
		// Act.
		await runSwitch( { setAsInitial: false } );

		// Assert.
		expect( invalidateCache ).not.toHaveBeenCalled();
		expect( load ).toHaveBeenCalled();
	} );

	it( 'leaves the loader alone when the switch is not the initial document', async () => {
		// Arrange.
		run.mockRejectedValueOnce( 'Close document has been canceled.' );

		// Act & Assert.
		await expect( runSwitch( { setAsInitial: false } ) ).rejects.toBeDefined();
		expect( loader.show ).not.toHaveBeenCalled();
		expect( loader.hide ).not.toHaveBeenCalled();
	} );
} );
