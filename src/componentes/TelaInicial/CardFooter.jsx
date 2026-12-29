
function CardFooter(props) {
    return (
        <div className="card-footer">
            <img className="icons-footer" alt="icon footer" src={props.icon} />

                <strong>{props.contato}</strong>
                {/* <p className="no-m">{props.msg}</p> */}

        </div>
    )
}

export default CardFooter