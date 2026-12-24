import { act } from '@testing-library/react';

const nextFrame = () => new Promise< void >( ( resolve ) => requestAnimationFrame( () => resolve() ) );

export async function actAndFlushFrame( callback: () => void ) {
	await act( async () => {
		callback();
		await nextFrame();
	} );
}
