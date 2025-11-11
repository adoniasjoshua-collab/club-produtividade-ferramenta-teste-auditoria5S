async function loadData(path) {
    const response = await fetch(path);
    if (!response.ok) {
        throw new Error(`Falha ao carregar ${path}`);
    }
    return response.json();
}
export { loadData };
