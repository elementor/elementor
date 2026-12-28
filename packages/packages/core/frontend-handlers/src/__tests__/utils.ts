export const nextFrame = () => new Promise( ( resolve ) => requestAnimationFrame( resolve ) );

export const waitForObserver = async () => {
	await nextFrame();
	await nextFrame();
};
