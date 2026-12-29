import './sistema.css';

function SistemaPersonalizado() {

    return (
        <div className='container-sistema'>
            <div className='sistema-card SB'>
                <div className="divSelect">
                    <label htmlFor="sistema" className="title-label">Edite o sistema:</label>
                    <div>Mto conteudo.</div>
                </div>
                <button className="confirm" >Confirmar</button>
            </div>
        </div>
    )
}

export default SistemaPersonalizado